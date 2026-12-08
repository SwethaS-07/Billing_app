import 'package:billing_app/core/error/failure.dart';
import 'package:billing_app/features/billing/domain/entities/customer.dart';
import 'package:billing_app/features/billing/domain/entities/pos_sale.dart';
import 'package:billing_app/features/billing/domain/entities/sale_transaction.dart';
import 'package:billing_app/features/billing/domain/repositories/pos_sale_repository.dart';
import 'package:billing_app/features/billing/domain/usecases/customer_usecases.dart';
import 'package:billing_app/features/billing/presentation/bloc/billing_bloc.dart';
import 'package:billing_app/features/billing/presentation/pages/checkout_page.dart';
import 'package:billing_app/features/product/domain/entities/product.dart';
import 'package:billing_app/features/product/domain/usecases/product_usecases.dart';
import 'package:billing_app/features/shop/domain/entities/shop.dart';
import 'package:billing_app/features/shop/domain/repositories/shop_repository.dart';
import 'package:billing_app/features/shop/domain/usecases/shop_usecases.dart';
import 'package:billing_app/features/shop/presentation/bloc/shop_bloc.dart';
import 'package:fpdart/fpdart.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:flutter_test/flutter_test.dart';

void main() {
  testWidgets('Review Order displays the product name within its table cell', (
    tester,
  ) async {
    await tester.binding.setSurfaceSize(const Size(390, 844));

    final sales = _FakePosSaleRepository();
    final billingBloc = _createBillingBloc(sales);
    final shopRepository = _FakeShopRepository();
    final shopBloc = ShopBloc(
      getShopUseCase: GetShopUseCase(shopRepository),
      updateShopUseCase: UpdateShopUseCase(shopRepository),
    );
    addTearDown(() async {
      await billingBloc.close();
      await shopBloc.close();
      await tester.binding.setSurfaceSize(null);
    });

    const product = Product(
      id: 'boro-plus',
      name: 'Boro Plus',
      price: 100,
      stock: 5,
    );
    final cartLoaded = billingBloc.stream.firstWhere(
      (state) => state.cartItems.isNotEmpty,
    );
    billingBloc.add(const AddProductToCartEvent(product));
    await cartLoaded;

    await tester.pumpWidget(
      MultiBlocProvider(
        providers: [
          BlocProvider.value(value: billingBloc),
          BlocProvider.value(value: shopBloc),
        ],
        child: const MaterialApp(home: CheckoutPage()),
      ),
    );
    await tester.pumpAndSettle();

    final productNameFinder = find.text('1 x Boro Plus');
    expect(productNameFinder, findsOneWidget);
    final productName = tester.widget<Text>(productNameFinder);
    expect(productName.maxLines, 2);
    expect(productName.overflow, TextOverflow.ellipsis);
    expect(tester.getSize(productNameFinder).width, greaterThan(60));
    expect(tester.takeException(), isNull);
    expect(sales.submissions, isEmpty);
  });
}

BillingBloc _createBillingBloc(_FakePosSaleRepository sales) {
  return BillingBloc(
    getProductByBarcodeOrSkuUseCase: _UnusedProductLookup(),
    getCustomerByPhoneUseCase: _UnusedGetCustomerByPhone(),
    addCustomerUseCase: _UnusedAddCustomer(),
    updateCustomerUseCase: _UnusedUpdateCustomer(),
    posSaleRepository: sales,
  );
}

class _FakePosSaleRepository implements PosSaleRepository {
  final List<PosSaleSubmission> submissions = [];

  @override
  Future<void> saveSale(PosSaleSubmission sale) async {
    submissions.add(sale);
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

class _FakeShopRepository implements ShopRepository {
  @override
  Future<Either<Failure, Shop>> getShop() async => Right(const Shop());

  @override
  Future<Either<Failure, void>> updateShop(Shop shop) async =>
      const Right(null);
}

class _UnusedProductLookup implements GetProductByBarcodeOrSkuUseCase {
  @override
  Future<Either<Failure, Product>> call(String params) async =>
      Left(ApiFailure('Product lookup is not used in this test.'));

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
