import 'package:billing_app/core/error/failure.dart';
import 'package:billing_app/features/billing/domain/usecases/customer_usecases.dart';
import 'package:billing_app/features/billing/domain/entities/pos_sale.dart';
import 'package:billing_app/features/billing/domain/entities/customer.dart';
import 'package:billing_app/features/billing/domain/entities/sale_transaction.dart';
import 'package:billing_app/features/billing/domain/repositories/pos_sale_repository.dart';
import 'package:billing_app/features/billing/presentation/bloc/billing_bloc.dart';
import 'package:billing_app/features/product/domain/entities/product.dart';
import 'package:billing_app/features/product/domain/usecases/product_usecases.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:fpdart/fpdart.dart';

void main() {
  test(
    'failed backend save keeps cart and retries with the same bill ID',
    () async {
      final sales = _FakePosSaleRepository(failuresRemaining: 1);
      final bloc = _createBillingBloc(
        (_) async => Left(ApiFailure('unused')),
        sales,
      );
      const product = Product(
        id: 'backend:cake',
        slug: 'cake',
        name: 'Cake',
        price: 12.5,
        stock: 100,
        isBackendManaged: true,
      );

      final cartLoaded = bloc.stream.firstWhere(
        (state) => state.cartItems.isNotEmpty,
      );
      bloc.add(const AddProductToCartEvent(product));
      await cartLoaded;

      final failedSave = bloc.stream.firstWhere(
        (state) => state.error != null && !state.isSavingBill,
      );
      bloc.add(SendInvoiceEvent());
      final failedState = await failedSave;
      expect(failedState.invoiceSuccess, isFalse);
      expect(failedState.cartItems, hasLength(1));

      final successfulSave = bloc.stream.firstWhere(
        (state) => state.invoiceSuccess,
      );
      bloc.add(SendInvoiceEvent());
      await successfulSave;

      expect(sales.submissions, hasLength(2));
      expect(sales.submissions[0].billId, sales.submissions[1].billId);
      expect(sales.submissions[1].items.single.productSlug, 'cake');
      await bloc.close();
    },
  );

  test(
    'local-only bills remain available without a backend submission',
    () async {
      final sales = _FakePosSaleRepository();
      final bloc = _createBillingBloc(
        (_) async => Left(ApiFailure('unused')),
        sales,
      );
      const product = Product(
        id: 'local:1',
        name: 'Local product',
        price: 3,
        stock: 100,
      );

      final cartLoaded = bloc.stream.firstWhere(
        (state) => state.cartItems.isNotEmpty,
      );
      bloc.add(const AddProductToCartEvent(product));
      await cartLoaded;

      final successfulSave = bloc.stream.firstWhere(
        (state) => state.invoiceSuccess,
      );
      bloc.add(SendInvoiceEvent());
      await successfulSave;

      expect(sales.submissions, isEmpty);
      await bloc.close();
    },
  );

  test(
    'scanning a SKU adds product and repeated scans increase quantity',
    () async {
      const product = Product(
        id: 'backend:cake',
        name: 'Cake',
        sku: 'cake-sku',
        price: 12.5,
        stock: 100,
        isBackendManaged: true,
      );
      final lookedUpValues = <String>[];
      final bloc = _createBillingBloc((value) async {
        lookedUpValues.add(value);
        return Right(product);
      });

      final firstScan = bloc.stream.firstWhere(
        (state) => state.cartItems.length == 1,
      );
      bloc.add(const ScanBarcodeEvent('cake-sku'));
      await firstScan;

      final secondScan = bloc.stream.firstWhere(
        (state) => state.cartItems.single.quantity == 2,
      );
      bloc.add(const ScanBarcodeEvent('cake-sku'));
      final state = await secondScan;

      expect(lookedUpValues, ['cake-sku', 'cake-sku']);
      expect(state.cartItems.single.product.id, 'backend:cake');
      expect(state.cartItems.single.total, 25);
      expect(state.totalAmount, 25);
      await bloc.close();
    },
  );

  test('unknown scan reports Product not found', () async {
    final bloc = _createBillingBloc(
      (_) async => Left(ApiFailure('Product not found')),
    );
    final errorState = bloc.stream.firstWhere((state) => state.error != null);

    bloc.add(const ScanBarcodeEvent('UNKNOWN'));

    expect((await errorState).error, 'Product not found: UNKNOWN');
    await bloc.close();
  });

  test('cart rejects quantities above the synchronized stock', () async {
    final bloc = _createBillingBloc((_) async => Left(ApiFailure('unused')));
    const product = Product(id: 'local:eggs', name: 'Eggs', price: 4, stock: 2);
    final rejected = bloc.stream.firstWhere((state) => state.error != null);

    bloc.add(const AddProductToCartEvent(product, quantity: 3));

    final state = await rejected;
    expect(state.cartItems, isEmpty);
    expect(state.error, contains('Only 2 Eggs available'));
    await bloc.close();
  });
}

BillingBloc _createBillingBloc(
  Future<Either<Failure, Product>> Function(String) lookup, [
  PosSaleRepository? sales,
]) {
  return BillingBloc(
    getProductByBarcodeOrSkuUseCase: _ProductLookup(lookup),
    getCustomerByPhoneUseCase: _UnusedGetCustomerByPhone(),
    addCustomerUseCase: _UnusedAddCustomer(),
    updateCustomerUseCase: _UnusedUpdateCustomer(),
    posSaleRepository: sales ?? _FakePosSaleRepository(),
  );
}

class _FakePosSaleRepository implements PosSaleRepository {
  final List<PosSaleSubmission> submissions = [];
  int failuresRemaining;

  _FakePosSaleRepository({this.failuresRemaining = 0});

  @override
  Future<void> saveSale(PosSaleSubmission sale) async {
    submissions.add(sale);
    if (failuresRemaining > 0) {
      failuresRemaining--;
      throw StateError('connection unavailable');
    }
  }

  @override
  Future<List<Customer>> getCustomers() async => const [];

  @override
  Future<List<SaleTransaction>> getSales({
    DateTime? from,
    DateTime? to,
    int? customerId,
  }) async => const [];

  @override
  Future<void> recordPayment({
    required String billId,
    required String idempotencyKey,
    required double amount,
  }) async {}
}

class _ProductLookup implements GetProductByBarcodeOrSkuUseCase {
  final Future<Either<Failure, Product>> Function(String) lookup;

  _ProductLookup(this.lookup);

  @override
  Future<Either<Failure, Product>> call(String params) => lookup(params);

  @override
  dynamic noSuchMethod(Invocation invocation) => super.noSuchMethod(invocation);
}

class _UnusedGetCustomerByPhone implements GetCustomerByPhoneUseCase {
  @override
  dynamic noSuchMethod(Invocation invocation) => super.noSuchMethod(invocation);
}

class _UnusedAddCustomer implements AddCustomerUseCase {
  @override
  dynamic noSuchMethod(Invocation invocation) => super.noSuchMethod(invocation);
}

class _UnusedUpdateCustomer implements UpdateCustomerUseCase {
  @override
  dynamic noSuchMethod(Invocation invocation) => super.noSuchMethod(invocation);
}
