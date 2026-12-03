import 'package:fpdart/fpdart.dart';

import '../../../../core/error/failure.dart';
import '../../domain/entities/product_collection.dart';
import '../../domain/entities/product.dart';
import '../../domain/entities/product_image_upload.dart';
import '../../domain/entities/product_sync_result.dart';

abstract class ProductRepository {
  Future<Either<Failure, ProductSyncResult>> getProducts();
  Future<Either<Failure, List<ProductCollection>>> getCollections();
  Future<Either<Failure, Product>> getProductByBarcodeOrSku(String value);
  Future<Either<Failure, void>> addProduct(
    Product product, {
    ProductImageUpload? image,
  });
  Future<Either<Failure, void>> updateProduct(Product product);
  Future<Either<Failure, void>> deleteProduct(String id);
}
