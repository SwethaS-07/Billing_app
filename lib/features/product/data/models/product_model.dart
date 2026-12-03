import 'package:hive/hive.dart';

import '../../domain/entities/product.dart';

part 'product_model.g.dart'; // Hive generator

@HiveType(typeId: 0)
class ProductModel extends Product {
  @override
  @HiveField(0)
  final String id;
  @override
  @HiveField(1)
  final String name;
  @override
  @HiveField(2)
  final String? barcode; // Made nullable
  @override
  @HiveField(3)
  final double price;
  @override
  @HiveField(4)
  final int stock;
  @override
  @HiveField(5)
  final String? imageUrl; // Optional product image

  @override
  @HiveField(6)
  final String? slug;
  @override
  @HiveField(7)
  final String? sku;
  @override
  @HiveField(8)
  final String? collectionSlug;
  @override
  @HiveField(9)
  final bool? inStock;
  @override
  @HiveField(10, defaultValue: false)
  final bool isBackendManaged;
  @override
  @HiveField(11)
  final String? subcategorySlug;
  @override
  @HiveField(12)
  final String? brandSlug;
  @override
  @HiveField(13)
  final bool? isVisible;

  const ProductModel({
    required this.id,
    required this.name,
    this.barcode,
    this.slug,
    this.sku,
    this.collectionSlug,
    this.subcategorySlug,
    this.brandSlug,
    required this.price,
    required this.stock,
    this.imageUrl,
    this.inStock,
    this.isVisible,
    this.isBackendManaged = false,
  }) : super(
         id: id,
         name: name,
         barcode: barcode,
         slug: slug,
         sku: sku,
         collectionSlug: collectionSlug,
         subcategorySlug: subcategorySlug,
         brandSlug: brandSlug,
         price: price,
         stock: stock,
         imageUrl: imageUrl,
         inStock: inStock,
         isVisible: isVisible,
         isBackendManaged: isBackendManaged,
       );

  factory ProductModel.fromEntity(Product product) {
    return ProductModel(
      id: product.id,
      name: product.name,
      barcode: product.barcode,
      slug: product.slug,
      sku: product.sku,
      collectionSlug: product.collectionSlug,
      subcategorySlug: product.subcategorySlug,
      brandSlug: product.brandSlug,
      price: product.price,
      stock: product.stock,
      imageUrl: product.imageUrl,
      inStock: product.inStock,
      isVisible: product.isVisible,
      isBackendManaged: product.isBackendManaged,
    );
  }

  factory ProductModel.fromApiJson(
    Map<String, dynamic> json, {
    String Function(String)? resolveMediaUrl,
  }) {
    final slug = json['slug'];
    final name = json['name'];
    final price = json['price'];
    final rawStock = json['stock'];
    if (slug is! String || slug.isEmpty) {
      throw const FormatException('Product response is missing a slug.');
    }
    if (name is! String || name.isEmpty) {
      throw FormatException('Product "$slug" is missing a name.');
    }
    if (price is! num) {
      throw FormatException('Product "$slug" is missing a numeric price.');
    }
    if (rawStock is! int || rawStock < 0) {
      throw FormatException(
        'Product "$slug" is missing a valid stock quantity.',
      );
    }

    final rawImages = json['images'];
    final firstImage = rawImages is List && rawImages.isNotEmpty
        ? rawImages.first
        : null;
    final rawImageUrl = firstImage is Map && firstImage['src'] is String
        ? firstImage['src'] as String
        : null;
    final imageUrl = rawImageUrl == null
        ? null
        : (resolveMediaUrl?.call(rawImageUrl) ?? rawImageUrl);
    final rawSku = json['sku'];
    final rawCollection = json['collection'];
    final rawSubcategory = json['subcategory'];
    final rawBrand = json['brand'];
    final rawInStock = json['inStock'];
    final rawShowInApp = json['showInApp'];

    return ProductModel(
      id: 'backend:$slug',
      name: name,
      barcode: rawSku is String ? rawSku : null,
      slug: slug,
      sku: rawSku is String ? rawSku : null,
      collectionSlug: rawCollection is String ? rawCollection : null,
      subcategorySlug: rawSubcategory is String ? rawSubcategory : null,
      brandSlug: rawBrand is String ? rawBrand : null,
      price: price.toDouble(),
      stock: rawStock,
      imageUrl: imageUrl,
      inStock: rawInStock is bool ? rawInStock : null,
      isVisible: rawShowInApp is bool ? rawShowInApp : true,
      isBackendManaged: true,
    );
  }

  Product toEntity() {
    return Product(
      id: id,
      name: name,
      barcode: barcode,
      slug: slug,
      sku: sku,
      collectionSlug: collectionSlug,
      subcategorySlug: subcategorySlug,
      brandSlug: brandSlug,
      price: price,
      stock: stock,
      imageUrl: imageUrl,
      inStock: inStock,
      isVisible: isVisible,
      isBackendManaged: isBackendManaged,
    );
  }
}
