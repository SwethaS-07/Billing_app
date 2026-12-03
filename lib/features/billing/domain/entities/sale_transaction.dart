class SaleTransactionItem {
  final String name;
  final int quantity;
  final double price;
  final double total;

  const SaleTransactionItem({
    required this.name,
    required this.quantity,
    required this.price,
    required this.total,
  });
}

class SaleTransactionPayment {
  final double amount;
  final DateTime date;
  final String? idempotencyKey;
  final String? paymentMethod;

  const SaleTransactionPayment({
    required this.amount,
    required this.date,
    this.idempotencyKey,
    this.paymentMethod,
  });
}

class SaleTransaction {
  final String id;
  final String customerName;
  final String customerPhone;
  final String customerId;
  final String? backendBillId;
  final int? backendCustomerId;
  final DateTime date;
  final String paymentMethod;
  final double total;
  final double amountPaid;
  final double pendingAmount;
  final List<SaleTransactionItem> items;
  final List<SaleTransactionPayment> payments;

  const SaleTransaction({
    required this.id,
    required this.customerName,
    this.customerPhone = '',
    this.customerId = '',
    this.backendBillId,
    this.backendCustomerId,
    required this.date,
    required this.paymentMethod,
    required this.total,
    required this.amountPaid,
    required this.pendingAmount,
    this.items = const [],
    this.payments = const [],
  });

  bool get isQrPayment => paymentMethod == 'qr';

  String get billNumber {
    final backendId = backendBillId;
    if (backendId != null && backendId.isNotEmpty) {
      return backendId
          .substring(0, backendId.length < 8 ? backendId.length : 8)
          .toUpperCase();
    }
    return id;
  }

  String get paymentStatus {
    if (pendingAmount <= 0) return 'Paid';
    if (amountPaid > 0) return 'Partially paid';
    return 'Unpaid';
  }
}
