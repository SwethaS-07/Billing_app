import '../entities/pos_sale.dart';
import '../entities/customer.dart';
import '../entities/sale_transaction.dart';

abstract interface class PosSaleRepository {
  Future<void> saveSale(PosSaleSubmission sale);
  Future<List<Customer>> getCustomers();
  Future<List<SaleTransaction>> getSales({
    DateTime? from,
    DateTime? to,
    int? customerId,
  });
  Future<void> recordPayment({
    required String billId,
    required String idempotencyKey,
    required double amount,
  });
}
