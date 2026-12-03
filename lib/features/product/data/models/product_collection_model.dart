import 'package:hive/hive.dart';

import '../../domain/entities/product_collection.dart';
import 'product_collection_entry_model.dart';

part 'product_collection_model.g.dart';

@HiveType(typeId: 3)
class ProductCollectionModel extends ProductCollection {
  @HiveField(0)
  @override
  final String slug;

  @HiveField(1)
  @override
  final String name;

  @HiveField(2)
  @override
  final String? tagline;

  @HiveField(3)
  @override
  final String? imageUrl;

  @HiveField(4, defaultValue: <ProductCollectionEntryModel>[])
  @override
  final List<ProductCollectionEntryModel> subcategories;

  @HiveField(5, defaultValue: <ProductCollectionEntryModel>[])
  @override
  final List<ProductCollectionEntryModel> brands;

  const ProductCollectionModel({
    required this.slug,
    required this.name,
    this.tagline,
    this.imageUrl,
    this.subcategories = const [],
    this.brands = const [],
  }) : super(
         slug: slug,
         name: name,
         tagline: tagline,
         imageUrl: imageUrl,
         subcategories: subcategories,
         brands: brands,
       );

  factory ProductCollectionModel.fromApiJson(
    Map<String, dynamic> json, {
    String Function(String)? resolveMediaUrl,
  }) {
    final slug = json['slug'];
    final name = json['name'];
    if (slug is! String || slug.isEmpty) {
      throw const FormatException('Collection response is missing a slug.');
    }
    if (name is! String || name.isEmpty) {
      throw FormatException('Collection "$slug" is missing a name.');
    }

    final rawImage = json['image'];
    final rawImageUrl = rawImage is Map && rawImage['src'] is String
        ? rawImage['src'] as String
        : null;
    final imageUrl = rawImageUrl == null
        ? null
        : (resolveMediaUrl?.call(rawImageUrl) ?? rawImageUrl);
    final rawTagline = json['tagline'];

    return ProductCollectionModel(
      slug: slug,
      name: name,
      tagline: rawTagline is String ? rawTagline : null,
      imageUrl: imageUrl,
      subcategories: _parseEntries(
        json['subcategories'],
        resolveMediaUrl: resolveMediaUrl,
      ),
      brands: _parseEntries(json['brands'], resolveMediaUrl: resolveMediaUrl),
    );
  }

  factory ProductCollectionModel.fromEntity(ProductCollection collection) {
    return ProductCollectionModel(
      slug: collection.slug,
      name: collection.name,
      tagline: collection.tagline,
      imageUrl: collection.imageUrl,
      subcategories: collection.subcategories
          .map(ProductCollectionEntryModel.fromEntity)
          .toList(growable: false),
      brands: collection.brands
          .map(ProductCollectionEntryModel.fromEntity)
          .toList(growable: false),
    );
  }

  ProductCollection toEntity() => ProductCollection(
    slug: slug,
    name: name,
    tagline: tagline,
    imageUrl: imageUrl,
    subcategories: subcategories,
    brands: brands,
  );

  static List<ProductCollectionEntryModel> _parseEntries(
    dynamic rawEntries, {
    String Function(String)? resolveMediaUrl,
  }) {
    if (rawEntries == null) return const [];
    if (rawEntries is! List) {
      throw const FormatException('Catalog entries must be an array.');
    }
    return rawEntries
        .map((entry) {
          if (entry is! Map) {
            throw const FormatException('Catalog entry must be an object.');
          }
          return ProductCollectionEntryModel.fromApiJson(
            Map<String, dynamic>.from(entry),
            resolveMediaUrl: resolveMediaUrl,
          );
        })
        .toList(growable: false);
  }
}
