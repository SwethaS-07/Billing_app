import 'package:equatable/equatable.dart';

class ProductCollection extends Equatable {
  final String slug;
  final String name;
  final String? tagline;
  final String? imageUrl;
  final List<ProductCollectionEntry> subcategories;
  final List<ProductCollectionEntry> brands;

  const ProductCollection({
    required this.slug,
    required this.name,
    this.tagline,
    this.imageUrl,
    this.subcategories = const [],
    this.brands = const [],
  });

  @override
  List<Object?> get props => [
    slug,
    name,
    tagline,
    imageUrl,
    subcategories,
    brands,
  ];
}

class ProductCollectionEntry extends Equatable {
  final String slug;
  final String name;
  final String? imageUrl;

  const ProductCollectionEntry({
    required this.slug,
    required this.name,
    this.imageUrl,
  });

  @override
  List<Object?> get props => [slug, name, imageUrl];
}
