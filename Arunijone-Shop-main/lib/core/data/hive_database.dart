import 'package:hive_flutter/hive_flutter.dart';

import '../../features/product/data/models/product_collection_model.dart';
import '../../features/product/data/models/product_collection_entry_model.dart';
import '../../features/product/data/models/product_model.dart';
import '../../features/shop/data/models/shop_model.dart';
import '../../features/billing/data/models/customer_model.dart';

class HiveDatabase {
  static const String productBoxName = 'products';
  static const String productCollectionBoxName = 'product_collections';
  static const String shopBoxName = 'shop';
  static const String settingsBoxName = 'settings';
  static const String customerBoxName = 'customers';
  static const String transactionBoxName = 'transactions';
  static const String paymentOutboxBoxName = 'payment_outbox';

  static Future<void> init() async {
    await Hive.initFlutter();

    // Register Adapters
    Hive.registerAdapter(ProductModelAdapter());
    Hive.registerAdapter(ProductCollectionEntryModelAdapter());
    Hive.registerAdapter(ProductCollectionModelAdapter());
    Hive.registerAdapter(ShopModelAdapter());
    Hive.registerAdapter(CustomerModelAdapter());

    // Open Boxes
    await Hive.openBox<ProductModel>(productBoxName);
    await Hive.openBox<ProductCollectionModel>(productCollectionBoxName);
    await Hive.openBox<ShopModel>(shopBoxName);
    await Hive.openBox(settingsBoxName); // Generic box for simple key-value
    await Hive.openBox<CustomerModel>(customerBoxName);
    await Hive.openBox(
      transactionBoxName,
    ); // Generic box for daily transactions
    await Hive.openBox(paymentOutboxBoxName);
  }

  static Box<ProductModel> get productBox =>
      Hive.box<ProductModel>(productBoxName);
  static Box<ProductCollectionModel> get productCollectionBox =>
      Hive.box<ProductCollectionModel>(productCollectionBoxName);
  static Box<ShopModel> get shopBox => Hive.box<ShopModel>(shopBoxName);
  static Box get settingsBox => Hive.box(settingsBoxName);
  static Box<CustomerModel> get customerBox =>
      Hive.box<CustomerModel>(customerBoxName);
  static Box get transactionBox => Hive.box(transactionBoxName);
  static Box get paymentOutboxBox => Hive.box(paymentOutboxBoxName);
}
