import 'package:equatable/equatable.dart';

import 'product.dart';

class ProductSyncResult extends Equatable {
  final List<Product> products;
  final String? syncWarning;

  const ProductSyncResult({required this.products, this.syncWarning});

  @override
  List<Object?> get props => [products, syncWarning];
}
