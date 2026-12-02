import 'package:flutter/foundation.dart';
import 'package:fpdart/fpdart.dart';
import 'package:hive/hive.dart';

import '../../../../core/data/hive_database.dart';
import '../../../../core/error/failure.dart';
import '../../../../core/network/api_exception.dart';
import '../../domain/entities/product_collection.dart';
import '../../domain/entities/product.dart';
import '../../domain/entities/product_sync_result.dart';
import '../../domain/repositories/product_repository.dart';
import '../datasources/product_remote_data_source.dart';
import '../models/product_model.dart';

class ProductRepositoryImpl implements ProductRepository {
  final ProductRemoteDataSource remoteDataSource;

  const ProductRepositoryImpl({required this.remoteDataSource});

  @override
  Future<Either<Failure, ProductSyncResult>> getProducts() async {
    String? syncWarning;
    try {
      try {
        syncWarning = await _syncCollections();
      } on ApiException catch (error) {
        syncWarning = 'Collection sync failed: ${error.message}';
        debugPrint(syncWarning);
      }
      final remoteProducts = await remoteDataSource.getProducts();
      await _replaceBackendProducts(remoteProducts);
      if (!remoteProducts.any(
            (product) => product.isVisible != false && product.hasUsableImage,
          ) &&
          _cachedProducts().any((product) => !product.isBackendManaged)) {
        syncWarning = _appendWarning(
          syncWarning,
          'The backend returned no app-visible products; local products were retained.',
        );
      }
      return Right(
        ProductSyncResult(
          products: _cachedProducts(),
          syncWarning: syncWarning,
        ),
      );
    } on ApiException catch (error) {
      final cached = _cachedProducts();
      if (cached.isNotEmpty) {
        final warning = _appendWarning(
          syncWarning,
          'Product sync failed: ${error.message}. Showing cached products.',
        );
        debugPrint(warning);
        return Right(ProductSyncResult(products: cached, syncWarning: warning));
      }
      return Left(ApiFailure(error.message));
    } on HiveError catch (error) {
      return Left(CacheFailure(error.toString()));
    }
  }

  @override
  Future<Either<Failure, List<ProductCollection>>> getCollections() async {
    try {
      final collections = HiveDatabase.productCollectionBox.values
          .map((collection) => collection.toEntity())
          .toList(growable: false);
      return Right(collections);
    } on HiveError catch (error) {
      return Left(CacheFailure(error.toString()));
    }
  }

  @override
  Future<Either<Failure, Product>> getProductByBarcodeOrSku(
    String value,
  ) async {
    try {
      final normalizedValue = value.trim().toLowerCase();
      if (normalizedValue.isEmpty) {
        return Left(CacheFailure('Product not found'));
      }
      final box = HiveDatabase.productBox;
      final visibleProducts = box.values.where(
        (candidate) =>
            candidate.hasUsableImage &&
            (!candidate.isBackendManaged || candidate.isVisible != false),
      );
      ProductModel? product;
      for (final candidate in visibleProducts) {
        if (candidate.barcode?.trim().toLowerCase() == normalizedValue) {
          product = candidate;
          break;
        }
      }
      if (product == null) {
        for (final candidate in visibleProducts) {
          if (candidate.sku?.trim().toLowerCase() == normalizedValue) {
            product = candidate;
            break;
          }
        }
      }
      if (product == null) return Left(CacheFailure('Product not found'));
      return Right(product.toEntity());
    } on HiveError catch (error) {
      return Left(CacheFailure(error.toString()));
    }
  }

  @override
  Future<Either<Failure, void>> addProduct(Product product) async {
    try {
      final box = HiveDatabase.productBox;
      // You can use add() or put()
      final model = ProductModel.fromEntity(product);
      await box.put(model.id, model); // Using ID as key
      return const Right(null);
    } on HiveError catch (error) {
      return Left(CacheFailure(error.toString()));
    }
  }

  @override
  Future<Either<Failure, void>> updateProduct(Product product) async {
    try {
      final box = HiveDatabase.productBox;
      final model = ProductModel.fromEntity(product);
      await box.put(model.id, model);
      return const Right(null);
    } on HiveError catch (error) {
      return Left(CacheFailure(error.toString()));
    }
  }

  @override
  Future<Either<Failure, void>> deleteProduct(String id) async {
    try {
      final box = HiveDatabase.productBox;
      await box.delete(id);
      return const Right(null);
    } on HiveError catch (error) {
      return Left(CacheFailure(error.toString()));
    }
  }

  Future<String?> _syncCollections() async {
    final remoteCollections = await remoteDataSource.getCollections();
    if (remoteCollections.isEmpty) {
      if (HiveDatabase.productCollectionBox.isNotEmpty) {
        return 'The backend returned no collections; cached collections were retained.';
      }
      return null;
    }

    final box = HiveDatabase.productCollectionBox;
    final collectionsBySlug = {
      for (final collection in remoteCollections) collection.slug: collection,
    };
    await box.putAll(collectionsBySlug);

    final staleSlugs = box.keys
        .where((key) => key is String && !collectionsBySlug.containsKey(key))
        .cast<String>()
        .toList(growable: false);
    await box.deleteAll(staleSlugs);
    return null;
  }

  String _appendWarning(String? current, String next) =>
      current == null ? next : '$current $next';

  Future<void> _replaceBackendProducts(List<ProductModel> products) async {
    final box = HiveDatabase.productBox;
    final productsById = {
      for (final product in products)
        if (product.isVisible != false && product.hasUsableImage)
          product.id: product,
    };
    await box.putAll(productsById);

    final staleIds = box.values
        .where(
          (product) =>
              product.isBackendManaged && !productsById.containsKey(product.id),
        )
        .map((product) => product.id)
        .toList(growable: false);
    await box.deleteAll(staleIds);
  }

  List<Product> _cachedProducts() {
    return HiveDatabase.productBox.values
        .where(
          (product) =>
              product.hasUsableImage &&
              (!product.isBackendManaged || product.isVisible != false),
        )
        .map((product) => product.toEntity())
        .toList(growable: false);
  }
}
