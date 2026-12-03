import 'package:get_it/get_it.dart';
import 'package:dio/dio.dart';

import 'network/dio_client.dart';
import 'network/pos_device_token_store.dart';
import '../../features/product/data/repositories/product_repository_impl.dart';
import '../../features/product/data/datasources/product_remote_data_source.dart';
import '../../features/product/domain/repositories/product_repository.dart';
import '../../features/product/domain/usecases/product_usecases.dart';
import '../../features/product/presentation/bloc/product_bloc.dart';
import '../../features/shop/data/repositories/shop_repository_impl.dart';
import '../../features/shop/domain/repositories/shop_repository.dart';
import '../../features/shop/domain/usecases/shop_usecases.dart';
import '../../features/shop/presentation/bloc/shop_bloc.dart';
import '../../features/settings/data/repositories/printer_repository_impl.dart';
import '../../features/settings/domain/repositories/printer_repository.dart';
import '../../features/settings/presentation/bloc/printer_bloc.dart';
import '../../features/billing/data/repositories/customer_repository_impl.dart';
import '../../features/billing/data/repositories/pos_sale_repository_impl.dart';
import '../../features/billing/domain/repositories/customer_repository.dart';
import '../../features/billing/domain/repositories/pos_sale_repository.dart';
import '../../features/billing/domain/usecases/customer_usecases.dart';

final sl = GetIt.instance;

Future<void> init() async {
  // Features - Product
  sl.registerLazySingleton<Dio>(createDioClient);
  sl.registerLazySingleton<PosDeviceTokenStore>(
    () => const PosDeviceTokenStore(),
  );
  sl.registerLazySingleton<PosDeviceTokenReader>(
    () => sl<PosDeviceTokenStore>(),
  );
  sl.registerLazySingleton<PosSaleRepository>(
    () => PosSaleRepositoryImpl(dio: sl(), tokenStore: sl()),
  );
  sl.registerLazySingleton<ProductRemoteDataSource>(
    () => ProductRemoteDataSourceImpl(dio: sl(), tokenStore: sl()),
  );

  // Bloc
  sl.registerFactory(
    () => ProductBloc(
      getProductsUseCase: sl(),
      getCollectionsUseCase: sl(),
      addProductUseCase: sl(),
      updateProductUseCase: sl(),
      deleteProductUseCase: sl(),
    ),
  );

  sl.registerFactory(
    () => ShopBloc(getShopUseCase: sl(), updateShopUseCase: sl()),
  );

  sl.registerFactory(() => PrinterBloc(repository: sl()));

  // Use cases
  sl.registerLazySingleton(() => GetProductsUseCase(sl()));
  sl.registerLazySingleton(() => GetCollectionsUseCase(sl()));
  sl.registerLazySingleton(() => AddProductUseCase(sl()));
  sl.registerLazySingleton(() => UpdateProductUseCase(sl()));
  sl.registerLazySingleton(() => DeleteProductUseCase(sl()));
  sl.registerLazySingleton(() => GetProductByBarcodeOrSkuUseCase(sl()));

  // Customer use cases
  sl.registerLazySingleton(() => GetCustomerByPhoneUseCase(sl()));
  sl.registerLazySingleton(() => AddCustomerUseCase(sl()));
  sl.registerLazySingleton(() => UpdateCustomerUseCase(sl()));
  sl.registerLazySingleton(() => GetAllCustomersUseCase(sl()));

  // Repository
  sl.registerLazySingleton<ProductRepository>(
    () => ProductRepositoryImpl(remoteDataSource: sl()),
  );
  sl.registerLazySingleton<CustomerRepository>(() => CustomerRepositoryImpl());

  // Features - Shop
  // Use cases
  sl.registerLazySingleton(() => GetShopUseCase(sl()));
  sl.registerLazySingleton(() => UpdateShopUseCase(sl()));

  // Repository
  sl.registerLazySingleton<ShopRepository>(() => ShopRepositoryImpl());

  // Features - Settings / Printer
  sl.registerLazySingleton<PrinterRepository>(() => PrinterRepositoryImpl());
}
