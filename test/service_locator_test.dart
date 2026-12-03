import 'package:billing_app/core/network/pos_device_token_store.dart';
import 'package:billing_app/core/service_locator.dart' as di;
import 'package:billing_app/features/billing/presentation/bloc/billing_bloc.dart';
import 'package:flutter_test/flutter_test.dart';

void main() {
  setUp(() async {
    await di.sl.reset();
    await di.init();
  });

  tearDown(() async {
    await di.sl.reset();
  });

  test('registers the token reader before constructing BillingBloc', () async {
    expect(di.sl.isRegistered<PosDeviceTokenReader>(), isTrue);
    expect(di.sl<PosDeviceTokenReader>(), same(di.sl<PosDeviceTokenStore>()));

    final bloc = BillingBloc(
      getProductByBarcodeOrSkuUseCase: di.sl(),
      getCustomerByPhoneUseCase: di.sl(),
      addCustomerUseCase: di.sl(),
      updateCustomerUseCase: di.sl(),
      posSaleRepository: di.sl(),
    );

    expect(bloc, isA<BillingBloc>());
    await bloc.close();
  });
}
