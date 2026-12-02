import 'dart:convert';

import 'package:dio/dio.dart';

import '../../../../config/api_config.dart';
import '../../../../core/network/api_exception.dart';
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
}

class ProductRemoteDataSourceImpl implements ProductRemoteDataSource {
  final Dio dio;

  const ProductRemoteDataSourceImpl({required this.dio});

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
