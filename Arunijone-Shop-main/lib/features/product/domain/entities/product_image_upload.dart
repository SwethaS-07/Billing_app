import 'dart:typed_data';

import 'package:equatable/equatable.dart';

import 'product.dart';

class ProductImageUpload {
  final Uint8List bytes;
  final String fileName;
  final String mimeType;

  const ProductImageUpload({
    required this.bytes,
    required this.fileName,
    required this.mimeType,
  });
}

class AddProductParams extends Equatable {
  final Product product;
  final ProductImageUpload? image;

  const AddProductParams({required this.product, this.image});

  @override
  List<Object?> get props => [product, image];
}
