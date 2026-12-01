import 'package:billing_app/core/error/failure.dart';
import 'package:billing_app/features/billing/domain/usecases/customer_usecases.dart';
import 'package:billing_app/features/billing/presentation/bloc/billing_bloc.dart';
import 'package:billing_app/features/product/domain/entities/product.dart';
import 'package:billing_app/features/product/domain/usecases/product_usecases.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:fpdart/fpdart.dart';

void main() {
  test(
    'scanning a SKU adds product and repeated scans increase quantity',
    () async {
      const product = Product(
        id: 'backend:cake',
        name: 'Cake',
        sku: 'cake-sku',
        price: 12.5,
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
}

BillingBloc _createBillingBloc(
  Future<Either<Failure, Product>> Function(String) lookup,
) {
  return BillingBloc(
    getProductByBarcodeOrSkuUseCase: _ProductLookup(lookup),
    getCustomerByPhoneUseCase: _UnusedGetCustomerByPhone(),
    addCustomerUseCase: _UnusedAddCustomer(),
    updateCustomerUseCase: _UnusedUpdateCustomer(),
  );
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
