import '../entities/pos_sale.dart';

abstract interface class PosSaleRepository {
  Future<void> saveSale(PosSaleSubmission sale);
}
