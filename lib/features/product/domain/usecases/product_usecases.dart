import 'package:fpdart/fpdart.dart';

import '../../../../core/error/failure.dart';
import '../../../../core/usecase/usecase.dart';
import '../entities/product_collection.dart';
import '../entities/product.dart';
import '../entities/product_image_upload.dart';
import '../entities/product_sync_result.dart';
import '../repositories/product_repository.dart';

class GetProductsUseCase implements UseCase<ProductSyncResult, NoParams> {
  final ProductRepository repository;

  GetProductsUseCase(this.repository);

  @override
  Future<Either<Failure, ProductSyncResult>> call(NoParams params) {
    return repository.getProducts();
  }
}

class GetCollectionsUseCase
    implements UseCase<List<ProductCollection>, NoParams> {
  final ProductRepository repository;

  GetCollectionsUseCase(this.repository);

  @override
  Future<Either<Failure, List<ProductCollection>>> call(NoParams params) {
    return repository.getCollections();
  }
}

class AddProductUseCase implements UseCase<void, AddProductParams> {
  final ProductRepository repository;

  AddProductUseCase(this.repository);

  @override
  Future<Either<Failure, void>> call(AddProductParams params) {
    return repository.addProduct(params.product, image: params.image);
  }
}

class UpdateProductUseCase implements UseCase<void, Product> {
  final ProductRepository repository;

  UpdateProductUseCase(this.repository);

  @override
  Future<Either<Failure, void>> call(Product params) {
    return repository.updateProduct(params);
  }
}

class DeleteProductUseCase implements UseCase<void, String> {
  final ProductRepository repository;

  DeleteProductUseCase(this.repository);

  @override
  Future<Either<Failure, void>> call(String params) {
    return repository.deleteProduct(params);
  }
}

class GetProductByBarcodeOrSkuUseCase implements UseCase<Product, String> {
  final ProductRepository repository;

  GetProductByBarcodeOrSkuUseCase(this.repository);

  @override
  Future<Either<Failure, Product>> call(String params) {
    return repository.getProductByBarcodeOrSku(params);
  }
}
