import 'dart:convert';

import 'package:dio/dio.dart';

import '../../../../config/api_config.dart';
import '../../../../core/network/api_exception.dart';
import '../../../../core/network/pos_device_token_store.dart';
import '../../domain/entities/product.dart';
import '../../domain/entities/product_image_upload.dart';
import '../models/product_collection_model.dart';
import '../models/product_model.dart';

String? _readServerMessage(dynamic responseData) {
  if (responseData is! Map) return null;

  final parts = <String>[];
  final error = responseData['error'];
  if (error is String && error.trim().isNotEmpty) {
    parts.add(error.trim());
  }

  final details = responseData['details'];
  if (details is String && details.trim().isNotEmpty) {
    parts.add(details.trim());
  } else if (details is Map || details is List) {
    parts.add(jsonEncode(details));
  }

  return parts.isEmpty ? null : parts.join(': ');
}

abstract class ProductRemoteDataSource {
  Future<List<ProductModel>> getProducts();
  Future<List<ProductCollectionModel>> getCollections();
  Future<ProductModel> createProduct(
    Product product, {
    ProductImageUpload? image,
  });
}

class ProductRemoteDataSourceImpl implements ProductRemoteDataSource {
  final Dio dio;
  final PosDeviceTokenReader tokenStore;

  const ProductRemoteDataSourceImpl({
    required this.dio,
    required this.tokenStore,
  });

  @override
  Future<List<ProductModel>> getProducts() {
    return _getList(
      'app-products',
      (json) => ProductModel.fromApiJson(
        json,
        resolveMediaUrl: ApiConfig.resolveMediaUrl,
      ),
      endpointName: 'products',
    );
  }

  @override
  Future<List<ProductCollectionModel>> getCollections() {
    return _getList(
      'collections',
      (json) => ProductCollectionModel.fromApiJson(
        json,
        resolveMediaUrl: ApiConfig.resolveMediaUrl,
      ),
      endpointName: 'collections',
    );
  }

  @override
  Future<ProductModel> createProduct(
    Product product, {
    ProductImageUpload? image,
  }) async {
    final token = await tokenStore.read();
    if (token == null || token.trim().isEmpty) {
      throw const ApiException(
        'Configure a POS device token in Settings before adding products.',
      );
    }

    final fields = <String, dynamic>{
      'name': product.name,
      'barcode': product.barcode ?? '',
      'price': product.price.toString(),
      'collectionSlug': product.collectionSlug ?? '',
    };
    dynamic requestData = fields;
    if (image != null) {
      requestData = FormData.fromMap({
        ...fields,
        'image': MultipartFile.fromBytes(
          image.bytes,
          filename: image.fileName,
          contentType: DioMediaType.parse(image.mimeType),
        ),
      });
    }

    final Response<dynamic> response;
    try {
      response = await dio.post<dynamic>(
        '${ApiConfig.baseUrl}/api/v1/pos/products',
        data: requestData,
        options: Options(headers: {'Authorization': 'Bearer $token'}),
      );
    } on DioException catch (error) {
      final statusCode = error.response?.statusCode;
      final serverMessage = _readServerMessage(error.response?.data);
      throw ApiException(
        serverMessage ??
            (statusCode == null
                ? 'Unable to create product: ${error.message ?? error.type.name}.'
                : 'Unable to create product (HTTP $statusCode).'),
        statusCode: statusCode,
      );
    }

    if (response.data is! Map) {
      throw const ApiException(
        'The product creation endpoint returned an unexpected response.',
      );
    }
    try {
      return ProductModel.fromApiJson(
        Map<String, dynamic>.from(response.data as Map),
        resolveMediaUrl: ApiConfig.resolveMediaUrl,
      );
    } on FormatException catch (error) {
      throw ApiException('Invalid created product response: ${error.message}');
    } on TypeError {
      throw const ApiException(
        'Invalid created product response: object fields have unexpected types.',
      );
    }
  }

  Future<List<T>> _getList<T>(
    String path,
    T Function(Map<String, dynamic>) fromJson, {
    required String endpointName,
  }) async {
    final Response<dynamic> response;
    try {
      response = await dio.get<dynamic>(path);
    } on DioException catch (error) {
      final statusCode = error.response?.statusCode;
      final serverMessage = _readServerMessage(error.response?.data);
      final message = serverMessage != null
          ? '$serverMessage${statusCode == null ? '' : ' (HTTP $statusCode)'}'
          : statusCode == null
          ? 'Unable to fetch $endpointName: ${error.message ?? error.type.name}.'
          : 'Unable to fetch $endpointName (HTTP $statusCode).';
      throw ApiException(message, statusCode: statusCode);
    }

    if (response.data is! List) {
      throw ApiException(
        'The $endpointName endpoint returned an unexpected response.',
        statusCode: response.statusCode,
      );
    }

    try {
      return (response.data as List)
          .map((value) {
            if (value is! Map) {
              throw const FormatException(
                'Expected an object in the response.',
              );
            }
            return fromJson(Map<String, dynamic>.from(value));
          })
          .toList(growable: false);
    } on FormatException catch (error) {
      throw ApiException(
        'Invalid $endpointName response: ${error.message}',
        statusCode: response.statusCode,
      );
    } on TypeError {
      throw ApiException(
        'Invalid $endpointName response: object fields have unexpected types.',
        statusCode: response.statusCode,
      );
    }
  }
}
