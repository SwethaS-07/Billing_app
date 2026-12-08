import 'dart:convert';
import 'dart:io';
import 'dart:typed_data';

import 'package:billing_app/config/api_config.dart';
import 'package:billing_app/core/data/hive_database.dart';
import 'package:billing_app/core/error/failure.dart';
import 'package:billing_app/core/network/api_exception.dart';
import 'package:billing_app/core/network/pos_device_token_store.dart';
import 'package:billing_app/features/product/data/datasources/product_remote_data_source.dart';
import 'package:billing_app/features/product/data/models/product_collection_model.dart';
import 'package:billing_app/features/product/data/models/product_collection_entry_model.dart';
import 'package:billing_app/features/product/data/models/product_model.dart';
import 'package:billing_app/features/product/data/repositories/product_repository_impl.dart';
import 'package:billing_app/features/product/domain/entities/product.dart';
import 'package:billing_app/features/product/domain/entities/product_image_upload.dart';
import 'package:billing_app/features/product/domain/entities/product_sync_result.dart';
import 'package:dio/dio.dart';
import 'package:fpdart/fpdart.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:hive/hive.dart';

void main() {
  late Directory hiveDirectory;
  late Box<ProductModel> productBox;
  late Box<ProductCollectionModel> collectionBox;

  setUpAll(() async {
    hiveDirectory = await Directory.systemTemp.createTemp('product-sync-test');
    Hive.init(hiveDirectory.path);
    Hive.registerAdapter(ProductModelAdapter());
    Hive.registerAdapter(ProductCollectionEntryModelAdapter());
    Hive.registerAdapter(ProductCollectionModelAdapter());
    productBox = await Hive.openBox<ProductModel>(HiveDatabase.productBoxName);
    collectionBox = await Hive.openBox<ProductCollectionModel>(
      HiveDatabase.productCollectionBoxName,
    );
  });

  setUp(() async {
    await productBox.clear();
    await collectionBox.clear();
  });

  tearDownAll(() async {
    await Hive.close();
    await hiveDirectory.delete(recursive: true);
  });

  test('Dio source maps product and collection response arrays', () async {
    final adapter = _JsonResponseAdapter({
      '/api/v1/public/app-products': [
        {
          'slug': 'cake',
          'sku': '5427689',
          'name': 'Cake',
          'collection': 'cake',
          'subcategory': 'cupcakes',
          'brand': 'local-brand',
          'price': 20,
          'stock': 15,
          'inStock': true,
          'showInApp': true,
          'images': [
            {
              'src':
                  'https://project.supabase.co/storage/v1/object/public/product-image/cake.webp',
            },
          ],
        },
      ],
      '/api/v1/public/collections': [
        {
          'slug': 'cake',
          'name': 'Cakes',
          'tagline': 'Fresh cakes',
          'image': {'src': 'http://localhost:4000/cake.webp'},
          'subcategories': [
            {'slug': 'cupcakes', 'name': 'Cupcakes'},
          ],
          'brands': [
            {
              'slug': 'local-brand',
              'name': 'Local Brand',
              'image': {'src': 'http://localhost:4000/brand.webp'},
            },
          ],
        },
      ],
    });
    final dio = Dio(BaseOptions(baseUrl: 'http://backend.test/api/v1/public/'))
      ..httpClientAdapter = adapter;
    final source = ProductRemoteDataSourceImpl(
      dio: dio,
      tokenStore: const _TestTokenReader('test-token'),
    );

    final products = await source.getProducts();
    final collections = await source.getCollections();

    expect(adapter.requestPaths, [
      '/api/v1/public/app-products',
      '/api/v1/public/collections',
    ]);
    expect(products.single.id, 'backend:cake');
    expect(products.single.slug, 'cake');
    expect(products.single.sku, '5427689');
    expect(products.single.barcode, '5427689');
    expect(products.single.collectionSlug, 'cake');
    expect(products.single.subcategorySlug, 'cupcakes');
    expect(products.single.brandSlug, 'local-brand');
    expect(products.single.isVisible, isTrue);
    expect(products.single.price, 20);
    expect(products.single.stock, 15);
    expect(products.single.inStock, isTrue);
    expect(
      products.single.imageUrl,
      'https://project.supabase.co/storage/v1/object/public/product-image/cake.webp',
    );
    expect(collections.single.slug, 'cake');
    expect(collections.single.name, 'Cakes');
    expect(collections.single.subcategories.single.name, 'Cupcakes');
    expect(collections.single.brands.single.slug, 'local-brand');
    expect(
      collections.single.brands.single.imageUrl,
      ApiConfig.resolveMediaUrl('http://localhost:4000/brand.webp'),
    );
    dio.close();
  });

  test('Dio source reports non-success HTTP responses', () async {
    final adapter = _JsonResponseAdapter(
      {
        '/api/v1/public/app-products': {
          'error': 'Catalog service unavailable',
          'details': {'reason': 'maintenance'},
        },
      },
      statusCodes: {'/api/v1/public/app-products': 503},
    );
    final dio = Dio(BaseOptions(baseUrl: 'http://backend.test/api/v1/public/'))
      ..httpClientAdapter = adapter;
    final source = ProductRemoteDataSourceImpl(
      dio: dio,
      tokenStore: const _TestTokenReader('test-token'),
    );

    await expectLater(
      source.getProducts(),
      throwsA(
        isA<ApiException>()
            .having((error) => error.statusCode, 'statusCode', 503)
            .having(
              (error) => error.message,
              'message',
              allOf(
                contains('Catalog service unavailable'),
                contains('maintenance'),
              ),
            ),
      ),
    );
    dio.close();
  });

  test(
    'product creation sends POS authorization and maps the server record',
    () async {
      final adapter = _JsonResponseAdapter({
        '/api/v1/pos/products': {
          'slug': 'milk-biscuit',
          'sku': '8901063012981',
          'name': 'milk biscuit',
          'collection': 'groceries',
          'price': 150,
          'stock': 0,
          'inStock': false,
          'showInApp': true,
          'images': [],
        },
      });
      final dio = Dio(
        BaseOptions(baseUrl: 'http://backend.test/api/v1/public/'),
      )..httpClientAdapter = adapter;
      final source = ProductRemoteDataSourceImpl(
        dio: dio,
        tokenStore: const _TestTokenReader('test-token'),
      );

      final created = await source.createProduct(
        const Product(
          id: 'temporary-id',
          name: 'milk biscuit',
          barcode: '8901063012981',
          collectionSlug: 'groceries',
          price: 150,
        ),
      );

      expect(adapter.requestPaths, ['/api/v1/pos/products']);
      expect(
        adapter.requestOptions.single.headers['Authorization'],
        'Bearer test-token',
      );
      expect(created.id, 'backend:milk-biscuit');
      expect(created.barcode, '8901063012981');
      expect(created.price, 150);
      expect(created.imageUrl, isNull);
      dio.close();
    },
  );

  test(
    'product image is uploaded as a multipart file and uses the returned URL',
    () async {
      final adapter = _JsonResponseAdapter({
        '/api/v1/pos/products': {
          'slug': 'milk-biscuit',
          'sku': '8901063012981',
          'name': 'milk biscuit',
          'collection': 'groceries',
          'price': 150,
          'stock': 0,
          'inStock': false,
          'showInApp': true,
          'images': [
            {'src': 'https://images.example.test/milk-biscuit.webp'},
          ],
        },
      });
      final dio = Dio(
        BaseOptions(baseUrl: 'http://backend.test/api/v1/public/'),
      )..httpClientAdapter = adapter;
      final source = ProductRemoteDataSourceImpl(
        dio: dio,
        tokenStore: const _TestTokenReader('test-token'),
      );

      final created = await source.createProduct(
        const Product(
          id: 'temporary-id',
          name: 'milk biscuit',
          barcode: '8901063012981',
          collectionSlug: 'groceries',
          price: 150,
        ),
        image: ProductImageUpload(
          bytes: Uint8List.fromList([1, 2, 3]),
          fileName: 'milk-biscuit.png',
          mimeType: 'image/png',
        ),
      );
      final formData = adapter.requestOptions.single.data as FormData;

      expect(formData.files.single.key, 'image');
      expect(formData.files.single.value.filename, 'milk-biscuit.png');
      expect(created.imageUrl, 'https://images.example.test/milk-biscuit.webp');
      dio.close();
    },
  );

  test(
    'legacy local products keep defaults for synchronization metadata',
    () async {
      final model = ProductModel.fromEntity(
        const Product(
          id: 'legacy-id',
          name: 'Legacy product',
          barcode: 'LEGACY',
          price: 12.5,
          stock: 4,
        ),
      );
      await productBox.put(model.id, model);
      final savedProduct = productBox.get('legacy-id')!;

      expect(savedProduct.slug, isNull);
      expect(savedProduct.sku, isNull);
      expect(savedProduct.collectionSlug, isNull);
      expect(savedProduct.subcategorySlug, isNull);
      expect(savedProduct.brandSlug, isNull);
      expect(savedProduct.inStock, isNull);
      expect(savedProduct.isVisible, isNull);
      expect(savedProduct.isBackendManaged, isFalse);
    },
  );

  test('sync is idempotent and retains local products', () async {
    await productBox.put(
      'manual-1',
      const ProductModel(
        id: 'manual-1',
        name: 'Local product',
        barcode: 'LOCAL1',
        price: 5,
        stock: 3,
        imageUrl: 'https://example.test/local.webp',
      ),
    );
    await productBox.put('backend:removed', _backendProduct('removed'));
    final source = _FakeProductRemoteDataSource(
      products: [_backendProduct('cake'), _backendProduct('banana')],
      collections: [
        ProductCollectionModel(
          slug: 'cake',
          name: 'Cakes',
          subcategories: const [
            ProductCollectionEntryModel(slug: 'cupcakes', name: 'Cupcakes'),
          ],
          brands: const [
            ProductCollectionEntryModel(slug: 'local', name: 'Local Brand'),
          ],
        ),
      ],
    );
    final repository = ProductRepositoryImpl(remoteDataSource: source);

    final first = await _productsFrom(repository.getProducts());
    final second = await _productsFrom(repository.getProducts());
    final collections = await repository.getCollections();

    expect(first.map((product) => product.id).toSet().length, 3);
    expect(second.map((product) => product.id).toSet().length, 3);
    expect(productBox.length, 3);
    expect(productBox.containsKey('backend:removed'), isFalse);
    expect(productBox.containsKey('manual-1'), isTrue);
    expect(collectionBox.length, 1);
    final syncedCollections = collections.fold(
      (failure) => throw StateError(failure.message),
      (value) => value,
    );
    expect(syncedCollections.single.slug, 'cake');
    expect(syncedCollections.single.subcategories.single.slug, 'cupcakes');
    expect(syncedCollections.single.brands.single.name, 'Local Brand');
  });

  test(
    'product creation failure does not report or cache a local-only product',
    () async {
      final repository = ProductRepositoryImpl(
        remoteDataSource: _FakeProductRemoteDataSource(
          createError: const ApiException('POS device token required'),
        ),
      );

      final result = await repository.addProduct(
        const Product(
          id: 'temporary-id',
          name: 'milk biscuit',
          barcode: '8901063012981',
          price: 150,
        ),
      );

      expect(result.isLeft(), isTrue);
      expect(productBox.get('temporary-id'), isNull);
      expect(productBox, isEmpty);
    },
  );

  test('a server refresh replaces a stale cached stock quantity', () async {
    await productBox.put('backend:cake', _backendProduct('cake', stock: 50));
    final repository = ProductRepositoryImpl(
      remoteDataSource: _FakeProductRemoteDataSource(
        products: [_backendProduct('cake', stock: 40)],
      ),
    );

    final refreshed = await _productsFrom(repository.getProducts());

    expect(refreshed.single.stock, 40);
    expect(productBox.get('backend:cake')!.stock, 40);

    final secondRefresh = await _productsFrom(
      ProductRepositoryImpl(
        remoteDataSource: _FakeProductRemoteDataSource(
          products: [_backendProduct('cake', stock: 15)],
        ),
      ).getProducts(),
    );
    expect(secondRefresh.single.stock, 15);
    expect(productBox.get('backend:cake')!.stock, 15);
  });

  test('API product without a numeric stock quantity is rejected', () {
    expect(
      () => ProductModel.fromApiJson({
        'slug': 'cake',
        'name': 'Cake',
        'price': 20,
      }),
      throwsA(isA<FormatException>()),
    );
  });

  test('API product accepts a missing SKU and preserves app visibility', () {
    final product = ProductModel.fromApiJson({
      'slug': 'cake',
      'name': 'Cake',
      'price': 20,
      'stock': 15,
      'sku': null,
      'showInApp': false,
    });

    expect(product.sku, isNull);
    expect(product.isVisible, isFalse);
  });

  test(
    'lookup resolves barcode and backend SKU and rejects unknown scans',
    () async {
      await productBox.put(
        'manual-1',
        const ProductModel(
          id: 'manual-1',
          name: 'Local product',
          barcode: 'LOCAL-BARCODE',
          price: 5,
          stock: 3,
          imageUrl: 'https://example.test/local.webp',
        ),
      );
      await productBox.put('backend:cake', _backendProduct('cake'));
      final repository = ProductRepositoryImpl(
        remoteDataSource: _FakeProductRemoteDataSource(),
      );

      final barcodeMatch = await repository.getProductByBarcodeOrSku(
        ' local-barcode ',
      );
      final skuMatch = await repository.getProductByBarcodeOrSku(' SKU-CAKE ');
      final missingMatch = await repository.getProductByBarcodeOrSku('unknown');

      expect(
        barcodeMatch.fold((_) => null, (product) => product.id),
        'manual-1',
      );
      expect(
        skuMatch.fold((_) => null, (product) => product.id),
        'backend:cake',
      );
      expect(
        missingMatch.fold((failure) => failure.message, (_) => null),
        'Product not found',
      );
    },
  );

  test('empty API responses remove backend products but retain local products and collections', () async {
    await productBox.put(
      'manual-1',
      const ProductModel(
        id: 'manual-1',
        name: 'Local product',
        barcode: 'LOCAL1',
        price: 5,
        stock: 3,
        imageUrl: 'https://example.test/local.webp',
      ),
    );
    await productBox.put('backend:cached', _backendProduct('cached'));
    await collectionBox.put('cached', _collection('cached'));
    final repository = ProductRepositoryImpl(
      remoteDataSource: _FakeProductRemoteDataSource(),
    );

    final result = await repository.getProducts();
    final syncResult = result.fold(
      (failure) => throw StateError(failure.message),
      (value) => value,
    );
    final collections = await repository.getCollections();

    expect(syncResult.products.map((product) => product.id), ['manual-1']);
    expect(
      syncResult.syncWarning,
      contains('no app-visible products; local products were retained'),
    );
    expect(productBox.containsKey('backend:cached'), isFalse);
    final cachedCollections = collections.fold(
      (failure) => throw StateError(failure.message),
      (value) => value,
    );
    expect(cachedCollections.single.slug, 'cached');
  });

  test(
    'app-hidden products are removed from cache and barcode/SKU lookup',
    () async {
      await productBox.put('backend:cake', _backendProduct('cake'));
      final repository = ProductRepositoryImpl(
        remoteDataSource: _FakeProductRemoteDataSource(
          products: [_backendProduct('cake', isVisible: false)],
        ),
      );

      final refreshed = await _productsFrom(repository.getProducts());
      final lookup = await repository.getProductByBarcodeOrSku('sku-cake');

      expect(refreshed, isEmpty);
      expect(productBox.containsKey('backend:cake'), isFalse);
      expect(
        lookup.fold((failure) => failure.message, (_) => null),
        'Product not found',
      );
    },
  );

  test(
    'products without images remain visible in app cache and lookup',
    () async {
      final noImage = ProductModel(
        id: 'backend:egg',
        name: 'Egg',
        slug: 'egg',
        sku: 'sku-egg',
        price: 10,
        stock: 20,
        isBackendManaged: true,
      );
      final repository = ProductRepositoryImpl(
        remoteDataSource: _FakeProductRemoteDataSource(
          products: [_backendProduct('cake'), noImage],
        ),
      );

      final products = await _productsFrom(repository.getProducts());
      final lookup = await repository.getProductByBarcodeOrSku('sku-egg');

      expect(products.map((product) => product.id), [
        'backend:cake',
        'backend:egg',
      ]);
      expect(productBox.containsKey('backend:egg'), isTrue);
      expect(
        lookup.fold((failure) => null, (product) => product.id),
        'backend:egg',
      );
    },
  );

  test(
    'API failure falls back to cache and is an error without a cache',
    () async {
      await productBox.put('backend:cached', _backendProduct('cached'));
      final offlineRepository = ProductRepositoryImpl(
        remoteDataSource: _FakeProductRemoteDataSource(
          productError: const ApiException('Backend unavailable'),
        ),
      );

      final cachedResult = await offlineRepository.getProducts();
      final cachedSync = cachedResult.fold(
        (failure) => throw StateError(failure.message),
        (value) => value,
      );
      expect(cachedSync.products.single.id, 'backend:cached');
      expect(cachedSync.syncWarning, contains('Showing cached products'));

      await productBox.clear();
      final emptyRepository = ProductRepositoryImpl(
        remoteDataSource: _FakeProductRemoteDataSource(
          productError: const ApiException('Backend unavailable'),
        ),
      );
      final result = await emptyRepository.getProducts();

      expect(result.fold((failure) => failure, (_) => null), isA<ApiFailure>());
    },
  );
}

ProductModel _backendProduct(
  String slug, {
  int stock = 0,
  bool isVisible = true,
}) => ProductModel(
  id: 'backend:$slug',
  name: slug,
  slug: slug,
  sku: 'sku-$slug',
  collectionSlug: 'collection-$slug',
  price: 10,
  stock: stock,
  inStock: true,
  isVisible: isVisible,
  imageUrl: 'https://example.test/$slug.webp',
  subcategorySlug: 'subcategory-$slug',
  brandSlug: 'brand-$slug',
  isBackendManaged: true,
);

ProductCollectionModel _collection(String slug) =>
    ProductCollectionModel(slug: slug, name: slug);

Future<List<Product>> _productsFrom(
  Future<Either<Failure, ProductSyncResult>> resultFuture,
) async {
  final result = await resultFuture;
  return result.fold(
    (failure) => throw StateError(failure.message),
    (syncResult) => syncResult.products,
  );
}

class _FakeProductRemoteDataSource implements ProductRemoteDataSource {
  final List<ProductModel> products;
  final List<ProductCollectionModel> collections;
  final ApiException? productError;
  final ApiException? createError;

  _FakeProductRemoteDataSource({
    this.products = const [],
    this.collections = const [],
    this.productError,
    this.createError,
  });

  @override
  Future<List<ProductModel>> getProducts() async {
    if (productError != null) throw productError!;
    return products;
  }

  @override
  Future<List<ProductCollectionModel>> getCollections() async => collections;

  @override
  Future<ProductModel> createProduct(
    Product product, {
    ProductImageUpload? image,
  }) async {
    if (createError != null) throw createError!;
    return ProductModel.fromEntity(product);
  }
}

class _JsonResponseAdapter implements HttpClientAdapter {
  final Map<String, Object?> responses;
  final Map<String, int> statusCodes;
  final List<String> requestPaths = [];
  final List<RequestOptions> requestOptions = [];

  _JsonResponseAdapter(this.responses, {this.statusCodes = const {}});

  @override
  Future<ResponseBody> fetch(
    RequestOptions options,
    Stream<Uint8List>? requestStream,
    Future<void>? cancelFuture,
  ) async {
    final path = options.uri.path;
    requestPaths.add(path);
    requestOptions.add(options);
    final statusCode = statusCodes[path] ?? 200;
    final payload = responses[path];
    if (payload == null && statusCode == 200) {
      return ResponseBody.fromString(
        '{"error":"Not found"}',
        404,
        headers: {
          Headers.contentTypeHeader: ['application/json'],
        },
      );
    }

    return ResponseBody.fromString(
      jsonEncode(payload ?? {'error': 'Request failed'}),
      statusCode,
      headers: {
        Headers.contentTypeHeader: ['application/json'],
      },
    );
  }

  @override
  void close({bool force = false}) {}
}

class _TestTokenReader implements PosDeviceTokenReader {
  final String? token;

  const _TestTokenReader(this.token);

  @override
  Future<String?> read() async => token;
}
