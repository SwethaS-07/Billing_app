import 'package:billing_app/features/billing/domain/entities/billing_history.dart';
import 'package:billing_app/features/billing/domain/entities/sale_transaction.dart';
import 'package:flutter_test/flutter_test.dart';

void main() {
  test('date presets use local calendar boundaries', () {
    final now = DateTime(2026, 12, 2, 23, 45);

    expect(
      billingDateWindow(BillingHistoryPeriod.today, now).start,
      DateTime(2026, 12, 2),
    );
    expect(
      billingDateWindow(BillingHistoryPeriod.yesterday, now).start,
      DateTime(2026, 12, 1),
    );
    expect(
      billingDateWindow(BillingHistoryPeriod.thisWeek, now).start,
      DateTime(2026, 11, 30),
    );
    expect(
      billingDateWindow(BillingHistoryPeriod.thisMonth, now).endExclusive,
      DateTime(2027, 1, 1),
    );
  });

  test('custom range includes both selected dates', () {
    final window = billingDateWindow(
      BillingHistoryPeriod.custom,
      DateTime(2026, 12, 2),
      customStart: DateTime(2026, 11, 29, 13),
      customEnd: DateTime(2026, 12, 1, 9),
    );

    expect(window.contains(DateTime(2026, 11, 29)), isTrue);
    expect(window.contains(DateTime(2026, 12, 1, 23, 59)), isTrue);
    expect(window.contains(DateTime(2026, 12, 2)), isFalse);
  });

  test(
    'daily collections use payment dates while sales and due use bill dates',
    () {
      final today = DateTime(2026, 12, 2, 10);
      final priorBill = SaleTransaction(
        id: 'old',
        customerName: 'Customer',
        date: DateTime(2026, 12, 1, 10),
        paymentMethod: 'cash',
        total: 40,
        amountPaid: 15,
        pendingAmount: 25,
        payments: [
          SaleTransactionPayment(amount: 10, date: DateTime(2026, 12, 1, 10)),
          SaleTransactionPayment(amount: 5, date: today),
        ],
      );
      final todayBill = SaleTransaction(
        id: 'today',
        customerName: 'Customer',
        date: today,
        paymentMethod: 'cash',
        total: 20,
        amountPaid: 5,
        pendingAmount: 15,
        payments: [SaleTransactionPayment(amount: 5, date: today)],
      );
      final window = billingDateWindow(
        BillingHistoryPeriod.today,
        DateTime(2026, 12, 2, 23),
      );

      final summaries = summarizeBillingHistory([priorBill, todayBill], window);

      expect(summaries, hasLength(1));
      expect(summaries.single.bills.map((bill) => bill.id), ['today']);
      expect(summaries.single.totalSales, 20);
      expect(summaries.single.amountCollected, 10);
      expect(summaries.single.outstandingDue, 15);
    },
  );

  test('custom range requires valid start and end dates', () {
    expect(
      () =>
          billingDateWindow(BillingHistoryPeriod.custom, DateTime(2026, 12, 2)),
      throwsArgumentError,
    );
    expect(
      () => billingDateWindow(
        BillingHistoryPeriod.custom,
        DateTime(2026, 12, 2),
        customStart: DateTime(2026, 12, 2),
        customEnd: DateTime(2026, 12, 1),
      ),
      throwsArgumentError,
    );
  });
}
