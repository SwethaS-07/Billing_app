class PosSaleLine {
  final String? productSlug;
  final String name;
  final int quantity;
  final double unitPrice;

  const PosSaleLine({
    required this.productSlug,
    required this.name,
    required this.quantity,
    required this.unitPrice,
  });
}

class PosSaleSubmission {
  final String billId;
  final String paymentMethod;
  final double amountPaid;
  final List<PosSaleLine> items;
  final String? customerName;
  final String? customerPhone;

  const PosSaleSubmission({
    required this.billId,
    required this.paymentMethod,
    required this.amountPaid,
    required this.items,
    this.customerName,
    this.customerPhone,
  });
}
