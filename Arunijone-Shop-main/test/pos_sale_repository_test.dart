import 'dart:convert';
import 'dart:typed_data';

import 'package:billing_app/core/network/api_exception.dart';
import 'package:billing_app/core/network/pos_device_token_store.dart';
import 'package:billing_app/features/billing/data/repositories/pos_sale_repository_impl.dart';
import 'package:billing_app/features/billing/domain/entities/pos_sale.dart';
import 'package:dio/dio.dart';
import 'package:flutter_test/flutter_test.dart';

void main() {
  test('submits the sale with its device token and idempotency ID', () async {
    const billId = 'c0d3ca3e-0b92-4ecf-8bf5-ef6cce3a2a12';
    final adapter = _CapturingAdapter(
      jsonEncode({
        'sale': {'billId': billId},
        'stock': [
          {'productSlug': 'cake', 'quantity': 15},
        ],
      }),
    );
    final dio = Dio()..httpClientAdapter = adapter;
    final repository = PosSaleRepositoryImpl(
      dio: dio,
      tokenStore: const _TokenReader('pos_one-time-token'),
    );

    await repository.saveSale(
      const PosSaleSubmission(
        billId: billId,
        paymentMethod: 'cash',
        amountPaid: 4,
        items: [
          PosSaleLine(
            productSlug: 'cake',
            name: 'Cake',
            quantity: 2,
            unitPrice: 2,
          ),
        ],
      ),
    );

    expect(adapter.request?.path, endsWith('/api/v1/pos/sales'));
    expect(
      adapter.request?.headers['Authorization'],
      'Bearer pos_one-time-token',
    );
    expect((adapter.request?.data as Map)['billId'], billId);
    expect(
      ((adapter.request?.data as Map)['items'] as List).single['productSlug'],
      'cake',
    );
    dio.close();
  });

  test('does not send a backend sale without a configured device token', () {
    final adapter = _CapturingAdapter('{}');
    final dio = Dio()..httpClientAdapter = adapter;
    final repository = PosSaleRepositoryImpl(
      dio: dio,
      tokenStore: const _TokenReader(null),
    );

    expect(
      () => repository.saveSale(
        const PosSaleSubmission(
          billId: 'c0d3ca3e-0b92-4ecf-8bf5-ef6cce3a2a12',
          paymentMethod: 'cash',
          amountPaid: 0,
          items: [],
        ),
      ),
      throwsA(isA<ApiException>()),
    );
    expect(adapter.request, isNull);
    dio.close();
  });
}

class _TokenReader implements PosDeviceTokenReader {
  final String? token;

  const _TokenReader(this.token);

  @override
  Future<String?> read() async => token;
}

class _CapturingAdapter implements HttpClientAdapter {
  final String responseJson;
  RequestOptions? request;

  _CapturingAdapter(this.responseJson);

  @override
  Future<ResponseBody> fetch(
    RequestOptions options,
    Stream<Uint8List>? requestStream,
    Future<void>? cancelFuture,
  ) async {
    request = options;
    return ResponseBody.fromString(
      responseJson,
      201,
      headers: {
        Headers.contentTypeHeader: [Headers.jsonContentType],
      },
    );
  }

  @override
  void close({bool force = false}) {}
}
