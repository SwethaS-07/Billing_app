import 'package:billing_app/core/error/failure.dart';
import 'package:billing_app/features/product/domain/entities/product.dart';
import 'package:billing_app/features/product/domain/entities/product_collection.dart';
import 'package:billing_app/features/product/domain/entities/product_sync_result.dart';
import 'package:billing_app/features/product/domain/repositories/product_repository.dart';
import 'package:billing_app/features/product/domain/usecases/product_usecases.dart';
import 'package:billing_app/features/product/presentation/bloc/product_bloc.dart';
import 'package:billing_app/features/product/presentation/pages/product_list_page.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:fpdart/fpdart.dart';

void main() {
  testWidgets('product list displays backend product and category details', (
    tester,
  ) async {
    final repository = _CatalogRepository(
      products: const [
        Product(
          id: 'backend:cake',
          slug: 'cake',
          name: 'Chocolate Cake',
          sku: '5427689',
          collectionSlug: 'cakes',
          price: 20,
          imageUrl: 'https://example.test/chocolate-cake.webp',
          isBackendManaged: true,
        ),
      ],
      collections: const [ProductCollection(slug: 'cakes', name: 'Cakes')],
    );
    final bloc = ProductBloc(
      getProductsUseCase: GetProductsUseCase(repository),
      getCollectionsUseCase: GetCollectionsUseCase(repository),
      addProductUseCase: AddProductUseCase(repository),
      updateProductUseCase: UpdateProductUseCase(repository),
      deleteProductUseCase: DeleteProductUseCase(repository),
    );
    addTearDown(bloc.close);

    await tester.pumpWidget(
      BlocProvider.value(
        value: bloc,
        child: const MaterialApp(home: ProductListPage()),
      ),
    );
    bloc.add(LoadProducts());
    await tester.pumpAndSettle();

    expect(find.text('Chocolate Cake'), findsOneWidget);
    expect(find.text('SKU: 5427689'), findsOneWidget);
    expect(find.text('Category: Cakes'), findsOneWidget);
    expect(find.text('₹20.00'), findsOneWidget);
    expect(find.text('Cakes'), findsOneWidget);
    expect(find.byType(Image), findsOneWidget);
  });
}

class _CatalogRepository implements ProductRepository {
  final List<Product> products;
  final List<ProductCollection> collections;

  const _CatalogRepository({required this.products, required this.collections});

  @override
  Future<Either<Failure, ProductSyncResult>> getProducts() async =>
      Right(ProductSyncResult(products: products));

  @override
  Future<Either<Failure, List<ProductCollection>>> getCollections() async =>
      Right(collections);

  @override
  Future<Either<Failure, void>> addProduct(Product product) async =>
      const Left(ApiFailure('Not used in this test.'));

  @override
  Future<Either<Failure, void>> updateProduct(Product product) async =>
      const Left(ApiFailure('Not used in this test.'));

  @override
  Future<Either<Failure, void>> deleteProduct(String id) async =>
      const Left(ApiFailure('Not used in this test.'));

  @override
  Future<Either<Failure, Product>> getProductByBarcodeOrSku(
    String value,
  ) async => const Left(ApiFailure('Not used in this test.'));
}
