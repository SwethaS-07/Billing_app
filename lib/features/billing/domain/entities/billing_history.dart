import 'sale_transaction.dart';

enum BillingHistoryPeriod { today, yesterday, thisWeek, thisMonth, custom }

class BillingDateWindow {
  final DateTime start;
  final DateTime endExclusive;

  const BillingDateWindow({required this.start, required this.endExclusive});

  bool contains(DateTime value) =>
      !value.isBefore(start) && value.isBefore(endExclusive);
}

class DailyBillingSummary {
  final DateTime date;
  final List<SaleTransaction> bills;
  final double totalSales;
  final double amountCollected;
  final double outstandingDue;

  const DailyBillingSummary({
    required this.date,
    required this.bills,
    required this.totalSales,
    required this.amountCollected,
    required this.outstandingDue,
  });
}

BillingDateWindow billingDateWindow(
  BillingHistoryPeriod period,
  DateTime now, {
  DateTime? customStart,
  DateTime? customEnd,
}) {
  final today = DateTime(now.year, now.month, now.day);
  switch (period) {
    case BillingHistoryPeriod.today:
      return BillingDateWindow(
        start: today,
        endExclusive: today.add(const Duration(days: 1)),
      );
    case BillingHistoryPeriod.yesterday:
      return BillingDateWindow(
        start: today.subtract(const Duration(days: 1)),
        endExclusive: today,
      );
    case BillingHistoryPeriod.thisWeek:
      final start = today.subtract(Duration(days: today.weekday - 1));
      return BillingDateWindow(
        start: start,
        endExclusive: start.add(const Duration(days: 7)),
      );
    case BillingHistoryPeriod.thisMonth:
      final start = DateTime(today.year, today.month);
      return BillingDateWindow(
        start: start,
        endExclusive: DateTime(today.year, today.month + 1),
      );
    case BillingHistoryPeriod.custom:
      if (customStart == null || customEnd == null) {
        throw ArgumentError('Custom date filters require both date bounds.');
      }
      final start = DateTime(
        customStart.year,
        customStart.month,
        customStart.day,
      );
      final end = DateTime(customEnd.year, customEnd.month, customEnd.day);
      if (end.isBefore(start)) {
        throw ArgumentError(
          'Custom date range end must not precede its start.',
        );
      }
      return BillingDateWindow(
        start: start,
        endExclusive: end.add(const Duration(days: 1)),
      );
  }
}

List<DailyBillingSummary> summarizeBillingHistory(
  Iterable<SaleTransaction> transactions,
  BillingDateWindow window,
) {
  final summaries = <DateTime, _MutableDailySummary>{};

  _MutableDailySummary forDate(DateTime value) {
    final date = DateTime(value.year, value.month, value.day);
    return summaries.putIfAbsent(date, () => _MutableDailySummary(date));
  }

  final allTransactions = transactions.toList(growable: false);
  for (final transaction in allTransactions) {
    if (!window.contains(transaction.date)) continue;
    final day = forDate(transaction.date);
    day.bills.add(transaction);
    day.totalSales += transaction.total;
    day.outstandingDue += transaction.pendingAmount;
  }

  for (final transaction in allTransactions) {
    if (transaction.payments.isEmpty) {
      if (window.contains(transaction.date)) {
        forDate(transaction.date).amountCollected += transaction.amountPaid;
      }
      continue;
    }

    final recordedAmount = transaction.payments.fold<double>(
      0,
      (sum, payment) => sum + payment.amount,
    );
    final initialAmount = transaction.amountPaid - recordedAmount;
    if (initialAmount > 0 && window.contains(transaction.date)) {
      forDate(transaction.date).amountCollected += initialAmount;
    }
    for (final payment in transaction.payments) {
      if (window.contains(payment.date)) {
        forDate(payment.date).amountCollected += payment.amount;
      }
    }
  }

  return summaries.values
      .map(
        (summary) => DailyBillingSummary(
          date: summary.date,
          bills: List.unmodifiable(summary.bills),
          totalSales: summary.totalSales,
          amountCollected: summary.amountCollected,
          outstandingDue: summary.outstandingDue,
        ),
      )
      .toList()
    ..sort((left, right) => right.date.compareTo(left.date));
}

class _MutableDailySummary {
  final DateTime date;
  final List<SaleTransaction> bills = [];
  double totalSales = 0;
  double amountCollected = 0;
  double outstandingDue = 0;

  _MutableDailySummary(this.date);
}
