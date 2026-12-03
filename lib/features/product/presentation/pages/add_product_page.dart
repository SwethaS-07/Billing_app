import 'package:flutter/services.dart';
import 'package:billing_app/core/widgets/input_label.dart';
import 'package:billing_app/core/widgets/primary_button.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:go_router/go_router.dart';
import 'package:image_picker/image_picker.dart';
import 'package:uuid/uuid.dart';

import '../bloc/product_bloc.dart';
import '../../domain/entities/product.dart';
import '../../domain/entities/product_image_upload.dart';
import '../../../../core/theme/app_theme.dart';
import '../../../../core/utils/app_validators.dart';

class AddProductPage extends StatefulWidget {
  const AddProductPage({super.key});

  @override
  State<AddProductPage> createState() => _AddProductPageState();
}

class _AddProductPageState extends State<AddProductPage> {
  final _formKey = GlobalKey<FormState>();
  String _name = '';
  String _barcode = '';
  double _price = 0.0;
  String? _collectionSlug;
  XFile? _selectedImage;
  Uint8List? _imageBytes;
  bool _isSubmitting = false;

  static const _maxImageBytes = 20 * 1024 * 1024;
  static const _imageMimeTypes = {
    'jpg': 'image/jpeg',
    'jpeg': 'image/jpeg',
    'png': 'image/png',
    'webp': 'image/webp',
    'avif': 'image/avif',
    'gif': 'image/gif',
    'tif': 'image/tiff',
    'tiff': 'image/tiff',
  };

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (mounted && context.read<ProductBloc>().state.collections.isEmpty) {
        context.read<ProductBloc>().add(LoadProducts());
      }
    });
  }

  void _scanBarcode() async {
    final result = await context.push<String>('/scanner');
    if (result != null && result.isNotEmpty) {
      setState(() {
        _barcode = result;
      });
    }
  }

  Future<void> _pickImage() async {
    try {
      final image = await ImagePicker().pickImage(source: ImageSource.gallery);
      if (image == null) return;

      final extension = image.name.split('.').last.toLowerCase();
      if (!_imageMimeTypes.containsKey(extension)) {
        _showError('Choose a JPG, PNG, WebP, AVIF, GIF, or TIFF image.');
        return;
      }
      if (await image.length() > _maxImageBytes) {
        _showError('Image must be 20 MB or smaller.');
        return;
      }
      final bytes = await image.readAsBytes();
      if (bytes.length > _maxImageBytes) {
        _showError('Image must be 20 MB or smaller.');
        return;
      }
      if (!mounted) return;
      setState(() {
        _selectedImage = image;
        _imageBytes = bytes;
      });
    } on PlatformException catch (error) {
      _showError(error.message ?? 'Could not open the photo gallery.');
    } on Exception catch (error) {
      _showError('Could not read the selected image: $error');
    }
  }

  void _showError(String message) {
    if (!mounted) return;
    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(content: Text(message), backgroundColor: Colors.red),
    );
  }

  void _submit() {
    if (_isSubmitting || !_formKey.currentState!.validate()) return;
    _formKey.currentState!.save();
    _barcode = _barcode.trim();

    if (_barcode.isNotEmpty) {
      final normalizedBarcode = _barcode.toLowerCase();
      final productState = context.read<ProductBloc>().state;
      final existingProduct = productState.products.where((product) {
        return product.barcode?.trim().toLowerCase() == normalizedBarcode ||
            product.sku?.trim().toLowerCase() == normalizedBarcode;
      }).firstOrNull;

      if (existingProduct != null) {
        _showError('Product with barcode "$_barcode" already exists.');
        return;
      }
    }

    final productState = context.read<ProductBloc>().state;
    final selectedCollection =
        _collectionSlug ?? productState.collections.firstOrNull?.slug;
    if (selectedCollection == null) {
      _showError(
        'No product categories are available. Create one in Admin Panel first.',
      );
      return;
    }

    final image = _selectedImage == null || _imageBytes == null
        ? null
        : ProductImageUpload(
            bytes: _imageBytes!,
            fileName: _selectedImage!.name,
            mimeType:
                _imageMimeTypes[_selectedImage!.name
                    .split('.')
                    .last
                    .toLowerCase()]!,
          );
    final product = Product(
      id: const Uuid().v4(),
      name: _name,
      barcode: _barcode.isEmpty ? null : _barcode,
      collectionSlug: selectedCollection,
      price: _price,
      imageUrl: null,
    );

    setState(() => _isSubmitting = true);
    context.read<ProductBloc>().add(AddProduct(product, image: image));
  }

  @override
  Widget build(BuildContext context) {
    return BlocListener<ProductBloc, ProductState>(
      listener: (context, state) {
        if (!_isSubmitting) return;
        if (state.status == ProductStatus.success) {
          _isSubmitting = false;
          context.pop();
        } else if (state.status == ProductStatus.error) {
          setState(() => _isSubmitting = false);
        }
      },
      child: Scaffold(
        appBar: AppBar(
          backgroundColor: Colors.transparent,
          elevation: 0,
          leading: IconButton(
            icon: Icon(
              Icons.chevron_left,
              size: 28,
              color: Theme.of(context).primaryColor,
            ),
            onPressed: () => context.pop(),
          ),
          title: const Text(
            'Add Product',
            style: TextStyle(fontWeight: FontWeight.bold, fontSize: 18),
          ),
          centerTitle: true,
        ),
        body: SafeArea(
          child: SingleChildScrollView(
            padding: const EdgeInsets.symmetric(horizontal: 20, vertical: 24),
            child: Form(
              key: _formKey,
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  const InputLabel(text: 'Barcode (optional)'),
                  Row(
                    children: [
                      Expanded(
                        child: TextFormField(
                          key: ValueKey(_barcode),
                          initialValue: _barcode,
                          decoration: const InputDecoration(
                            hintText: 'Scan or enter barcode (optional)',
                          ),
                          onSaved: (value) => _barcode = value ?? '',
                        ),
                      ),
                      const SizedBox(width: 12),
                      Container(
                        decoration: BoxDecoration(
                          color: AppTheme.primaryColor.withValues(alpha: 0.1),
                          borderRadius: BorderRadius.circular(12),
                        ),
                        child: IconButton(
                          icon: const Icon(
                            Icons.qr_code_scanner,
                            color: AppTheme.primaryColor,
                          ),
                          onPressed: _scanBarcode,
                          padding: const EdgeInsets.all(14),
                        ),
                      ),
                    ],
                  ),
                  const SizedBox(height: 6),
                  const Text(
                    'Leave barcode empty for store products without a barcode',
                    style: TextStyle(fontSize: 12, color: Color(0xFF4C669A)),
                  ),
                  const SizedBox(height: 24),
                  const InputLabel(text: 'Product Image (optional)'),
                  if (_imageBytes != null)
                    Padding(
                      padding: const EdgeInsets.only(bottom: 12),
                      child: ClipRRect(
                        borderRadius: BorderRadius.circular(12),
                        child: Image.memory(
                          _imageBytes!,
                          height: 180,
                          width: double.infinity,
                          fit: BoxFit.cover,
                        ),
                      ),
                    ),
                  Row(
                    children: [
                      OutlinedButton.icon(
                        onPressed: _isSubmitting ? null : _pickImage,
                        icon: const Icon(Icons.photo_library_outlined),
                        label: Text(
                          _selectedImage == null
                              ? 'Choose from gallery'
                              : 'Replace image',
                        ),
                      ),
                      if (_selectedImage != null) ...[
                        const SizedBox(width: 8),
                        TextButton.icon(
                          onPressed: _isSubmitting
                              ? null
                              : () => setState(() {
                                  _selectedImage = null;
                                  _imageBytes = null;
                                }),
                          icon: const Icon(Icons.delete_outline),
                          label: const Text('Remove'),
                        ),
                      ],
                    ],
                  ),
                  const SizedBox(height: 24),
                  const InputLabel(text: 'Category'),
                  BlocBuilder<ProductBloc, ProductState>(
                    buildWhen: (previous, current) =>
                        previous.collections != current.collections,
                    builder: (context, state) {
                      final collections = state.collections;
                      final selectedSlug =
                          collections.any(
                            (collection) => collection.slug == _collectionSlug,
                          )
                          ? _collectionSlug
                          : collections.firstOrNull?.slug;
                      return DropdownButtonFormField<String>(
                        key: ValueKey(
                          collections
                              .map((collection) => collection.slug)
                              .join(','),
                        ),
                        initialValue: selectedSlug,
                        decoration: const InputDecoration(
                          hintText: 'Choose a category',
                        ),
                        items: collections
                            .map(
                              (collection) => DropdownMenuItem(
                                value: collection.slug,
                                child: Text(collection.name),
                              ),
                            )
                            .toList(),
                        onChanged: _isSubmitting
                            ? null
                            : (value) =>
                                  setState(() => _collectionSlug = value),
                        validator: (value) =>
                            value == null ? 'Choose a product category' : null,
                        onSaved: (value) => _collectionSlug = value,
                      );
                    },
                  ),
                  const SizedBox(height: 24),
                  const InputLabel(text: 'Product Name'),
                  TextFormField(
                    decoration: const InputDecoration(
                      hintText: 'e.g. Basmati Rice',
                    ),
                    textCapitalization: TextCapitalization.words,
                    validator: AppValidators.required('Please enter a name'),
                    onSaved: (value) => _name = value!,
                  ),
                  const SizedBox(height: 24),
                  const InputLabel(text: 'Price'),
                  TextFormField(
                    keyboardType: const TextInputType.numberWithOptions(
                      decimal: true,
                    ),
                    decoration: const InputDecoration(
                      hintText: '0.00',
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
          icon: Icons.add_circle,
          label: 'Add Product',
          isLoading: _isSubmitting,
        ),
      ),
    );
  }
}
