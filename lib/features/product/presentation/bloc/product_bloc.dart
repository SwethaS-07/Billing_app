import 'package:bloc/bloc.dart';
import 'package:equatable/equatable.dart';

import '../../domain/entities/product.dart';
import '../../domain/entities/product_collection.dart';
import '../../domain/entities/product_image_upload.dart';
import '../../domain/usecases/product_usecases.dart';
import '../../../../core/usecase/usecase.dart';

part 'product_event.dart';
part 'product_state.dart';

class ProductBloc extends Bloc<ProductEvent, ProductState> {
  final GetProductsUseCase getProductsUseCase;
  final GetCollectionsUseCase getCollectionsUseCase;
  final AddProductUseCase addProductUseCase;
  final UpdateProductUseCase updateProductUseCase;
  final DeleteProductUseCase deleteProductUseCase;

  ProductBloc({
    required this.getProductsUseCase,
    required this.getCollectionsUseCase,
    required this.addProductUseCase,
    required this.updateProductUseCase,
    required this.deleteProductUseCase,
  }) : super(const ProductState()) {
    on<LoadProducts>(_onLoadProducts);
    on<AddProduct>(_onAddProduct);
    on<UpdateProduct>(_onUpdateProduct);
    on<DeleteProduct>(_onDeleteProduct);
  }

  Future<void> _onLoadProducts(
    LoadProducts event,
    Emitter<ProductState> emit,
  ) async {
    emit(state.copyWith(status: ProductStatus.loading));
    final result = await getProductsUseCase(NoParams());
    final collectionsResult = await getCollectionsUseCase(NoParams());
    final collections = collectionsResult.fold(
      (_) => state.collections,
      (collections) => collections,
    );
    final collectionWarning = collectionsResult.fold(
      (failure) => 'Categories could not be loaded: ${failure.message}',
      (_) => null,
    );

    result.fold(
      (failure) => emit(
        state.copyWith(
          status: ProductStatus.error,
          message: failure.message,
          collections: collections,
          syncWarning: collectionWarning,
          clearSyncWarning: collectionWarning == null,
        ),
      ),
      (syncResult) => emit(
        state.copyWith(
          status: ProductStatus.loaded,
          products: syncResult.products,
          collections: collections,
          syncWarning: syncResult.syncWarning ?? collectionWarning,
          clearSyncWarning:
              syncResult.syncWarning == null && collectionWarning == null,
        ),
      ),
    );
  }

  Future<void> _onAddProduct(
    AddProduct event,
    Emitter<ProductState> emit,
  ) async {
    emit(state.copyWith(status: ProductStatus.loading)); // Keep products
    final result = await addProductUseCase(
      AddProductParams(product: event.product, image: event.image),
    );
    result.fold(
      (failure) => emit(
        state.copyWith(status: ProductStatus.error, message: failure.message),
      ),
      (_) {
        emit(
          state.copyWith(
            status: ProductStatus.success,
            message: 'Product added successfully',
          ),
        );
        add(LoadProducts());
      },
    );
  }

  Future<void> _onUpdateProduct(
    UpdateProduct event,
    Emitter<ProductState> emit,
  ) async {
    emit(state.copyWith(status: ProductStatus.loading));
    final result = await updateProductUseCase(event.product);
    result.fold(
      (failure) => emit(
        state.copyWith(status: ProductStatus.error, message: failure.message),
      ),
      (_) {
        emit(
          state.copyWith(
            status: ProductStatus.success,
            message: 'Product updated successfully',
          ),
        );
        add(LoadProducts());
      },
    );
  }

  Future<void> _onDeleteProduct(
    DeleteProduct event,
    Emitter<ProductState> emit,
  ) async {
    emit(state.copyWith(status: ProductStatus.loading));
    final result = await deleteProductUseCase(event.id);
    result.fold(
      (failure) => emit(
        state.copyWith(status: ProductStatus.error, message: failure.message),
      ),
      (_) {
        emit(
          state.copyWith(
            status: ProductStatus.success,
            message: 'Product deleted successfully',
          ),
        );
        add(LoadProducts());
      },
    );
  }
}
