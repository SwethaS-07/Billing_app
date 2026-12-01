import 'package:hive/hive.dart';

import '../../domain/entities/product_collection.dart';

part 'product_collection_entry_model.g.dart';

@HiveType(typeId: 4)
class ProductCollectionEntryModel extends ProductCollectionEntry {
  @HiveField(0)
  @override
  final String slug;

  @HiveField(1)
  @override
  final String name;

  @HiveField(2)
  @override
  final String? imageUrl;

  const ProductCollectionEntryModel({
    required this.slug,
    required this.name,
    this.imageUrl,
  }) : super(slug: slug, name: name, imageUrl: imageUrl);

  factory ProductCollectionEntryModel.fromApiJson(
    Map<String, dynamic> json, {
    String Function(String)? resolveMediaUrl,
  }) {
    final slug = json['slug'];
    final name = json['name'];
    if (slug is! String || slug.isEmpty) {
      throw const FormatException('Catalog entry is missing a slug.');
    }
    if (name is! String || name.isEmpty) {
      throw FormatException('Catalog entry "$slug" is missing a name.');
    }

    final rawImage = json['image'];
    final rawImageUrl = rawImage is Map && rawImage['src'] is String
        ? rawImage['src'] as String
        : null;
    final imageUrl = rawImageUrl == null
        ? null
        : (resolveMediaUrl?.call(rawImageUrl) ?? rawImageUrl);

    return ProductCollectionEntryModel(
      slug: slug,
      name: name,
      imageUrl: imageUrl,
    );
  }

  factory ProductCollectionEntryModel.fromEntity(
    ProductCollectionEntry entry,
  ) => ProductCollectionEntryModel(
    slug: entry.slug,
    name: entry.name,
    imageUrl: entry.imageUrl,
  );
}
