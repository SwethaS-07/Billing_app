import 'package:billing_app/core/widgets/input_label.dart';
import 'package:billing_app/core/widgets/primary_button.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:go_router/go_router.dart';

import '../bloc/product_bloc.dart';
import '../../domain/entities/product.dart';
import '../../../../core/theme/app_theme.dart';
import '../../../../core/utils/app_validators.dart';

class EditProductPage extends StatefulWidget {
  final Product product;
  const EditProductPage({super.key, required this.product});

  @override
  State<EditProductPage> createState() => _EditProductPageState();
}

class _EditProductPageState extends State<EditProductPage> {
  final _formKey = GlobalKey<FormState>();
  late String _name;
  late double _price;
  late String? _barcode;
  late String? _imageUrl;

  @override
  void initState() {
    super.initState();
    _name = widget.product.name;
    _price = widget.product.price;
    _barcode = widget.product.barcode;
    _imageUrl = widget.product.imageUrl;
  }

  void _submit() {
    if (_formKey.currentState!.validate()) {
      _formKey.currentState!.save();

      final updatedProduct = Product(
        id: widget.product.id,
        name: _name,
        barcode: _barcode,
        slug: widget.product.slug,
        sku: widget.product.sku,
        collectionSlug: widget.product.collectionSlug,
        subcategorySlug: widget.product.subcategorySlug,
        brandSlug: widget.product.brandSlug,
        price: _price,
        stock: widget.product.stock,
        imageUrl: _imageUrl,
        inStock: widget.product.inStock,
        isVisible: widget.product.isVisible,
        isBackendManaged: widget.product.isBackendManaged,
      );

      context.read<ProductBloc>().add(UpdateProduct(updatedProduct));
      context.pop();
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        elevation: 0,
        leading: IconButton(
          icon: Icon(
            Icons.chevron_left,
            size: 32,
            color: Theme.of(context).primaryColor,
          ),
          onPressed: () => context.pop(),
        ),
        title: const Text(
          'Edit Product',
          style: TextStyle(fontWeight: FontWeight.bold, fontSize: 18),
        ),
        centerTitle: true,
      ),
      body: SafeArea(
        child: SingleChildScrollView(
          padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 24),
          child: Form(
            key: _formKey,
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                const InputLabel(text: 'Barcode (optional)'),
                TextFormField(
                  initialValue: _barcode ?? '',
                  decoration: const InputDecoration(
                    hintText: 'Barcode (optional)',
                  ),
                  onSaved: (value) =>
                      _barcode = value?.isEmpty == true ? null : value,
                ),
                const SizedBox(height: 24),

                const InputLabel(text: 'Product Image URL (optional)'),
                TextFormField(
                  initialValue: _imageUrl ?? '',
                  decoration: const InputDecoration(
                    hintText: 'Image URL (optional)',
                  ),
                  onSaved: (value) =>
                      _imageUrl = value?.isEmpty == true ? null : value,
                ),
                const SizedBox(height: 24),

                const InputLabel(text: 'Product Name'),
                TextFormField(
                  initialValue: _name,
                  textCapitalization: TextCapitalization.words,
                  validator: AppValidators.required('Please enter a name'),
                  onSaved: (value) => _name = value!,
                ),
                const SizedBox(height: 24),

                const InputLabel(text: 'Price'),
                TextFormField(
                  initialValue: _price.toStringAsFixed(2),
                  keyboardType: const TextInputType.numberWithOptions(
                    decimal: true,
                  ),
                  decoration: const InputDecoration(
                    prefixText: '₹ ',
                    prefixStyle: TextStyle(
                      fontSize: 16,
                      fontWeight: FontWeight.w500,
                      color: Colors.black,
                    ),
                  ),
                  validator: AppValidators.price,
                  onSaved: (value) => _price = double.parse(value!),
                ),
              ],
            ),
          ),
        ),
      ),
      bottomNavigationBar: PrimaryButton(
        onPressed: _submit,
        icon: Icons.save,
        label: 'Save Changes',
      ),
    );
  }
}
