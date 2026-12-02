import 'package:dio/dio.dart';
import 'package:flutter/foundation.dart';

import '../../../../config/api_config.dart';
import '../../../../core/network/api_exception.dart';
import '../../../../core/network/pos_device_token_store.dart';
import '../../domain/entities/customer.dart';
import '../../domain/entities/pos_sale.dart';
import '../../domain/entities/sale_transaction.dart';
import '../../domain/repositories/pos_sale_repository.dart';

class PosSaleRepositoryImpl implements PosSaleRepository {
  final Dio dio;
  final PosDeviceTokenReader tokenStore;

  const PosSaleRepositoryImpl({required this.dio, required this.tokenStore});

  @override
  Future<void> saveSale(PosSaleSubmission sale) async {
    final requestUrl = '${ApiConfig.baseUrl}/api/v1/pos/sales';
    final stopwatch = Stopwatch()..start();
    try {
      final response = await dio.post<Map<String, dynamic>>(
        requestUrl,
        options: await _authorizedOptions(),
        data: {
          'billId': sale.billId,
          'paymentMethod': sale.paymentMethod,
          'amountPaid': sale.amountPaid,
          if (sale.customerName?.trim().isNotEmpty == true &&
              sale.customerPhone?.trim().isNotEmpty == true)
            'customer': {
              'name': sale.customerName!.trim(),
              'phone': sale.customerPhone!.trim(),
            },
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

  @override
  Future<List<Customer>> getCustomers() async {
    final requestUrl = '${ApiConfig.baseUrl}/api/v1/pos/customers';
    final Response<dynamic> response;
    try {
      response = await dio.get<dynamic>(
        requestUrl,
        options: await _authorizedOptions(),
      );
    } on DioException catch (error) {
      throw _requestFailure(error, 'Could not load customer balances.');
    }

    final body = response.data;
    final rawCustomers = body is Map ? body['customers'] : null;
    if (rawCustomers is! List) {
      throw const ApiException(
        'The customer endpoint returned an invalid response.',
      );
    }
    try {
      return rawCustomers
          .map((value) {
            if (value is! Map) {
              throw const FormatException('Expected a customer object.');
            }
            final customer = Map<String, dynamic>.from(value);
            final id = customer['id'];
            final name = customer['name'];
            final phone = customer['phone'];
            final due = customer['dueAmount'];
            if (id is! int ||
                name is! String ||
                phone is! String ||
                due is! num) {
              throw const FormatException(
                'Customer fields have unexpected types.',
              );
            }
            return Customer(
              id: 'backend:$id',
              backendId: id,
              name: name,
              phone: phone,
              dueAmount: due.toDouble(),
            );
          })
          .toList(growable: false);
    } on FormatException catch (error) {
      throw ApiException('Invalid customer response: ${error.message}');
    } on TypeError {
      throw const ApiException(
        'Invalid customer response: unexpected field types.',
      );
    }
  }

  @override
  Future<List<SaleTransaction>> getSales({
    DateTime? from,
    DateTime? to,
    int? customerId,
  }) async {
    if ((from == null) != (to == null)) {
      throw ArgumentError('Both date range boundaries must be provided.');
    }
    final requestUrl = '${ApiConfig.baseUrl}/api/v1/pos/sales';
    final queryParameters = <String, dynamic>{
      if (from != null) 'from': from.toUtc().toIso8601String(),
      if (to != null) 'to': to.toUtc().toIso8601String(),
      if (customerId != null) 'customerId': customerId,
    };
    final Response<dynamic> response;
    try {
      response = await dio.get<dynamic>(
        requestUrl,
        queryParameters: queryParameters,
        options: await _authorizedOptions(),
      );
    } on DioException catch (error) {
      throw _requestFailure(error, 'Could not load bill history.');
    }

    final body = response.data;
    final rawSales = body is Map ? body['sales'] : null;
    if (rawSales is! List) {
      throw const ApiException(
        'The sales endpoint returned an invalid response.',
      );
    }
    try {
      return rawSales.map(_parseSale).toList(growable: false);
    } on FormatException catch (error) {
      throw ApiException('Invalid sales response: ${error.message}');
    } on TypeError {
      throw const ApiException(
        'Invalid sales response: unexpected field types.',
      );
    }
  }

  @override
  Future<void> recordPayment({
    required String billId,
    required String idempotencyKey,
    required double amount,
  }) async {
    final requestUrl = '${ApiConfig.baseUrl}/api/v1/pos/sales/$billId/payments';
    final Response<dynamic> response;
    try {
      response = await dio.post<dynamic>(
        requestUrl,
        options: await _authorizedOptions(),
        data: {'idempotencyKey': idempotencyKey, 'amount': amount},
      );
    } on DioException catch (error) {
      throw _requestFailure(error, 'Could not record the payment.');
    }

    final body = response.data;
    final savedSale = body is Map ? body['sale'] : null;
    if (savedSale is! Map || savedSale['billId'] != billId) {
      throw const ApiException(
        'The backend returned an invalid payment response.',
      );
    }
  }

  Future<Options> _authorizedOptions() async {
    final token = await tokenStore.read();
    if (token == null || token.trim().isEmpty) {
      throw const ApiException(
        'Configure a POS device token in Settings before accessing the backend ledger.',
      );
    }
    return Options(headers: {'Authorization': 'Bearer $token'});
  }

  ApiException _requestFailure(DioException error, String fallback) {
    final responseBody = error.response?.data;
    final apiMessage = responseBody is Map ? responseBody['error'] : null;
    return ApiException(
      apiMessage is String ? apiMessage : (error.message ?? fallback),
      statusCode: error.response?.statusCode,
    );
  }

  SaleTransaction _parseSale(dynamic value) {
    if (value is! Map) {
      throw const FormatException('Expected a bill object.');
    }
    final sale = Map<String, dynamic>.from(value);
    final billId = sale['billId'];
    final createdAt = sale['createdAt'];
    final total = sale['total'];
    final amountPaid = sale['amountPaid'];
    final pendingAmount = sale['pendingAmount'];
    final paymentMethod = sale['paymentMethod'];
    if (billId is! String ||
        createdAt is! String ||
        total is! num ||
        amountPaid is! num ||
        pendingAmount is! num ||
        paymentMethod is! String) {
      throw const FormatException('Bill fields have unexpected types.');
    }
    final date = DateTime.tryParse(createdAt);
    if (date == null) throw const FormatException('Bill date is invalid.');

    final customerValue = sale['customer'];
    String customerId = '';
    int? backendCustomerId;
    String customerName = '';
    String customerPhone = '';
    if (customerValue is Map) {
      final customer = Map<String, dynamic>.from(customerValue);
      final rawId = customer['id'];
      if (rawId is int) {
        backendCustomerId = rawId;
        customerId = 'backend:$rawId';
      }
      customerName = customer['name'] is String
          ? customer['name'] as String
          : '';
      customerPhone = customer['phone'] is String
          ? customer['phone'] as String
          : '';
    }

    final items = <SaleTransactionItem>[];
    final rawItems = sale['items'];
    if (rawItems is! List) {
      throw const FormatException('Bill items are missing.');
    }
    for (final rawItem in rawItems) {
      if (rawItem is! Map) continue;
      final item = Map<String, dynamic>.from(rawItem);
      final quantity = item['quantity'];
      final price = item['unitPrice'];
      final lineTotal = item['lineTotal'];
      if (quantity is! int || price is! num || lineTotal is! num) {
        throw const FormatException('Bill item fields have unexpected types.');
      }
      items.add(
        SaleTransactionItem(
          name: item['name'] is String ? item['name'] as String : '',
          quantity: quantity,
          price: price.toDouble(),
          total: lineTotal.toDouble(),
        ),
      );
    }

    final payments = <SaleTransactionPayment>[];
    final rawPayments = sale['payments'];
    if (rawPayments is! List) {
      throw const FormatException('Bill payments are missing.');
    }
    for (final rawPayment in rawPayments) {
      if (rawPayment is! Map) continue;
      final payment = Map<String, dynamic>.from(rawPayment);
      final amount = payment['amount'];
      final paidAt = payment['paidAt'];
      if (amount is! num || paidAt is! String) {
        throw const FormatException('Payment fields have unexpected types.');
      }
      final paymentDate = DateTime.tryParse(paidAt);
      if (paymentDate == null) {
        throw const FormatException('Payment date is invalid.');
      }
      payments.add(
        SaleTransactionPayment(
          amount: amount.toDouble(),
          date: paymentDate.toLocal(),
          idempotencyKey: payment['idempotencyKey'] is String
              ? payment['idempotencyKey'] as String
              : null,
          paymentMethod: payment['paymentMethod'] is String
              ? payment['paymentMethod'] as String
              : null,
        ),
      );
    }

    return SaleTransaction(
      id: 'backend:$billId',
      backendBillId: billId,
      backendCustomerId: backendCustomerId,
      customerId: customerId,
      customerName: customerName,
      customerPhone: customerPhone,
      date: date.toLocal(),
      paymentMethod: paymentMethod,
      total: total.toDouble(),
      amountPaid: amountPaid.toDouble(),
      pendingAmount: pendingAmount.toDouble(),
      items: items,
      payments: payments,
    );
  }
}
