import 'package:equatable/equatable.dart';

class Product extends Equatable {
  final String
  id; // Using barcode as ID usually, but keeping separate ID is safer
  final String name;
  final String?
  barcode; // Made nullable so products without barcode can persist
  final String? slug;
  final String? sku;
  final String? collectionSlug;
  final String? subcategorySlug;
  final String? brandSlug;
  final double price;
  final int stock; // Optional implementation detail
  final String? imageUrl; // Optional product image (asset path or network URL)
  final bool? inStock;
  final bool? isVisible;
  final bool isBackendManaged;

  const Product({
    required this.id,
    required this.name,
    this.barcode,
    this.slug,
    this.sku,
    this.collectionSlug,
    this.subcategorySlug,
    this.brandSlug,
    required this.price,
    this.stock = 0,
    this.imageUrl,
    this.inStock,
    this.isVisible,
    this.isBackendManaged = false,
  });

  bool get hasUsableImage {
    final imageUri = Uri.tryParse(imageUrl?.trim() ?? '');
    return imageUri != null &&
        (imageUri.scheme == 'http' || imageUri.scheme == 'https') &&
        imageUri.host.isNotEmpty;
  }

  @override
  List<Object?> get props => [
    id,
    name,
    barcode,
    slug,
    sku,
    collectionSlug,
    subcategorySlug,
    brandSlug,
    price,
    stock,
    imageUrl,
    inStock,
    isVisible,
    isBackendManaged,
  ];
}
