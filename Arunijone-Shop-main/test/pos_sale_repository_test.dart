import 'dart:convert';
import 'dart:typed_data';

import 'package:billing_app/core/network/api_exception.dart';
import 'package:billing_app/core/network/pos_device_token_store.dart';
import 'package:billing_app/features/billing/data/repositories/pos_sale_repository_impl.dart';
import 'package:billing_app/features/billing/domain/entities/pos_sale.dart';
import 'package:dio/dio.dart';
import 'package:flutter_test/flutter_test.dart';

void main() {
  const billId = 'c0d3ca3e-0b92-4ecf-8bf5-ef6cce3a2a12';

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

  test('loads authenticated customer and bill ledger responses', () async {
    final customersAdapter = _CapturingAdapter(
      jsonEncode({
        'customers': [
          {
            'id': 7,
            'name': 'Customer',
            'phone': '1234567890',
            'dueAmount': 12.5,
          },
        ],
      }),
    );
    final customersDio = Dio()..httpClientAdapter = customersAdapter;
    final repository = PosSaleRepositoryImpl(
      dio: customersDio,
      tokenStore: const _TokenReader('pos_one-time-token'),
    );

    final customers = await repository.getCustomers();

    expect(customers, hasLength(1));
    expect(customers.single.backendId, 7);
    expect(customers.single.dueAmount, 12.5);
    expect(customersAdapter.request?.path, endsWith('/api/v1/pos/customers'));
    expect(
      customersAdapter.request?.headers['Authorization'],
      'Bearer pos_one-time-token',
    );
    customersDio.close();

    final salesAdapter = _CapturingAdapter(
      jsonEncode({
        'sales': [
          {
            'billId': billId,
            'createdAt': '2026-12-02T10:00:00.000Z',
            'total': 20,
            'amountPaid': 5,
            'pendingAmount': 15,
            'paymentMethod': 'cash',
            'customer': {'id': 7, 'name': 'Customer', 'phone': '1234567890'},
            'items': [
              {'name': 'Eggs', 'quantity': 2, 'unitPrice': 10, 'lineTotal': 20},
            ],
            'payments': [
              {
                'idempotencyKey': 'initial:$billId',
                'amount': 5,
                'paymentMethod': 'cash',
                'paidAt': '2026-12-02T10:00:00.000Z',
              },
            ],
          },
        ],
      }),
    );
    final salesDio = Dio()..httpClientAdapter = salesAdapter;
    final salesRepository = PosSaleRepositoryImpl(
      dio: salesDio,
      tokenStore: const _TokenReader('pos_one-time-token'),
    );

    final sales = await salesRepository.getSales();

    expect(sales.single.backendBillId, billId);
    expect(sales.single.backendCustomerId, 7);
    expect(sales.single.total, 20);
    expect(sales.single.payments.single.amount, 5);
    expect(salesAdapter.request?.path, endsWith('/api/v1/pos/sales'));
    expect(
      salesAdapter.request?.headers['Authorization'],
      'Bearer pos_one-time-token',
    );
    salesDio.close();
  });

  test('records an authenticated idempotent bill payment', () async {
    final adapter = _CapturingAdapter(
      jsonEncode({
        'sale': {'billId': billId},
      }),
    );
    final dio = Dio()..httpClientAdapter = adapter;
    final repository = PosSaleRepositoryImpl(
      dio: dio,
      tokenStore: const _TokenReader('pos_one-time-token'),
    );
    const paymentId = '70f09ed4-857b-4be7-82d0-c82bd91c0d53';

    await repository.recordPayment(
      billId: billId,
      idempotencyKey: paymentId,
      amount: 5,
    );

    expect(
      adapter.request?.path,
      endsWith('/api/v1/pos/sales/$billId/payments'),
    );
    expect(
      adapter.request?.headers['Authorization'],
      'Bearer pos_one-time-token',
    );
    expect(
      (adapter.request?.data as Map<String, dynamic>)['idempotencyKey'],
      paymentId,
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
