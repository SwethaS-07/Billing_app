part of 'product_bloc.dart';

enum ProductStatus { initial, loading, loaded, error, success }

class ProductState extends Equatable {
  final ProductStatus status;
  final List<Product> products;
  final List<ProductCollection> collections;
  final String? message;
  final String? syncWarning;

  const ProductState({
    this.status = ProductStatus.initial,
    this.products = const [],
    this.collections = const [],
    this.message,
    this.syncWarning,
  });

  ProductState copyWith({
    ProductStatus? status,
    List<Product>? products,
    List<ProductCollection>? collections,
    String? message,
    String? syncWarning,
    bool clearSyncWarning = false,
  }) {
    return ProductState(
      status: status ?? this.status,
      products: products ?? this.products,
      collections: collections ?? this.collections,
      message: message, // Allow clearing message if not passed? No, usually distinct event.
      // But for copyWith, let's say if message passed is null, we keep it?
      // Or we want to set it to null?
      // Let's assume transient message.
      syncWarning: clearSyncWarning ? null : (syncWarning ?? this.syncWarning),
    );
  }

  @override
  List<Object?> get props => [
    status,
    products,
    collections,
    message,
    syncWarning,
  ];
}
