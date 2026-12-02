import 'package:dio/dio.dart';
import 'package:flutter/foundation.dart';

import '../../../../config/api_config.dart';
import '../../../../core/network/api_exception.dart';
import '../../../../core/network/pos_device_token_store.dart';
import '../../domain/entities/pos_sale.dart';
import '../../domain/repositories/pos_sale_repository.dart';

class PosSaleRepositoryImpl implements PosSaleRepository {
  final Dio dio;
  final PosDeviceTokenReader tokenStore;

  const PosSaleRepositoryImpl({required this.dio, required this.tokenStore});

  @override
  Future<void> saveSale(PosSaleSubmission sale) async {
    final token = await tokenStore.read();
    if (token == null || token.trim().isEmpty) {
      throw const ApiException(
        'Configure a POS device token in Settings before saving this bill.',
      );
    }

    final requestUrl = '${ApiConfig.baseUrl}/api/v1/pos/sales';
    final stopwatch = Stopwatch()..start();
    try {
      final response = await dio.post<Map<String, dynamic>>(
        requestUrl,
        options: Options(headers: {'Authorization': 'Bearer $token'}),
        data: {
          'billId': sale.billId,
          'paymentMethod': sale.paymentMethod,
          'amountPaid': sale.amountPaid,
          'items': sale.items
              .map(
                (item) => {
                  'productSlug': item.productSlug,
                  'name': item.name,
                  'quantity': item.quantity,
                  'unitPrice': item.unitPrice,
                },
              )
              .toList(growable: false),
        },
      );
      stopwatch.stop();
      debugPrint(
        '[POS] POST $requestUrl completed in '
        '${stopwatch.elapsedMilliseconds}ms (HTTP ${response.statusCode})',
      );
      final savedSale = response.data?['sale'];
      if (savedSale is! Map || savedSale['billId'] != sale.billId) {
        throw const ApiException(
          'The backend returned an invalid bill response.',
        );
      }
    } on DioException catch (error) {
      stopwatch.stop();
      debugPrint(
        '[POS] POST $requestUrl failed after '
        '${stopwatch.elapsedMilliseconds}ms '
        '(Dio ${error.type.name}, HTTP ${error.response?.statusCode ?? 'no response'})',
      );
      final responseBody = error.response?.data;
      final apiMessage = responseBody is Map ? responseBody['error'] : null;
      throw ApiException(
        apiMessage is String
            ? apiMessage
            : (error.message ?? 'Could not save the bill to the backend.'),
        statusCode: error.response?.statusCode,
      );
    }
  }
}
