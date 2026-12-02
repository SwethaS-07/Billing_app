import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:hive_flutter/hive_flutter.dart';
import 'package:intl/intl.dart';

import '../../../../core/data/hive_database.dart';
import '../../domain/entities/billing_history.dart';
import '../../domain/entities/sale_transaction.dart';
import '../bloc/billing_bloc.dart';
import '../widgets/transaction_card.dart';

class HistoryPage extends StatefulWidget {
  const HistoryPage({super.key});

  @override
  State<HistoryPage> createState() => _HistoryPageState();
}

class _HistoryPageState extends State<HistoryPage> {
  late final ValueListenable<Box> _transactionsListenable;

  List<SaleTransaction> _transactions = const [];
  BillingHistoryPeriod _period = BillingHistoryPeriod.today;
  DateTime? _customStart;
  DateTime? _customEnd;
  String? _syncWarning;
  String? _error;
  bool _isLoading = true;
  bool _refreshInProgress = false;

  @override
  void initState() {
    super.initState();
    _transactionsListenable = HiveDatabase.transactionBox.listenable();
    _transactionsListenable.addListener(_load);
    _load();
  }

  @override
  void dispose() {
    _transactionsListenable.removeListener(_load);
    super.dispose();
  }

  Future<void> _load() async {
    if (_refreshInProgress) return;
    _refreshInProgress = true;
    try {
      final billingBloc = context.read<BillingBloc>();
      final warning = await billingBloc.refreshRemoteLedger();
      final transactions = await billingBloc.getRecentTransactions();
      if (!mounted) return;

      setState(() {
        _transactions = transactions;
        _syncWarning = warning;
        _error = null;
        _isLoading = false;
      });
    } catch (error) {
      if (!mounted) return;
      setState(() {
        _error = 'Could not load bill history: $error';
        _isLoading = false;
      });
    } finally {
      _refreshInProgress = false;
    }
  }

  BillingDateWindow get _window => billingDateWindow(
    _period,
    DateTime.now(),
    customStart: _customStart,
    customEnd: _customEnd,
  );

  List<DailyBillingSummary> get _summaries =>
      summarizeBillingHistory(_transactions, _window);

  Future<void> _selectPeriod(BillingHistoryPeriod? period) async {
    if (period == null) return;
    if (period == BillingHistoryPeriod.custom) {
      final now = DateTime.now();
      final range = await showDateRangePicker(
        context: context,
        firstDate: DateTime(2000),
        lastDate: DateTime(now.year + 1, now.month, now.day),
        initialDateRange: DateTimeRange(
          start: _customStart ?? DateTime(now.year, now.month, now.day),
          end: _customEnd ?? DateTime(now.year, now.month, now.day),
        ),
      );
      if (range == null || !mounted) return;
      setState(() {
        _period = period;
        _customStart = range.start;
        _customEnd = range.end;
      });
      return;
    }
    setState(() => _period = period);
  }

  @override
  Widget build(BuildContext context) {
    final summaries = _summaries;
    final bills = summaries.expand((summary) => summary.bills).toList();

    return Scaffold(
      appBar: AppBar(
        title: const Text(
          'Bill History',
          style: TextStyle(fontWeight: FontWeight.bold, fontSize: 18),
        ),
        centerTitle: true,
        actions: [
          IconButton(
            tooltip: 'Refresh history',
            onPressed: _load,
            icon: const Icon(Icons.refresh),
          ),
        ],
      ),
      body: RefreshIndicator(
        onRefresh: _load,
        child: ListView(
          physics: const AlwaysScrollableScrollPhysics(),
          padding: const EdgeInsets.fromLTRB(20, 8, 20, 24),
          children: [
            if (_syncWarning != null) _buildWarning(_syncWarning!),
            if (_error != null) _buildWarning(_error!, isError: true),
            _buildPeriodSelector(),
            const SizedBox(height: 12),
            _buildSummaryCard(summaries),
            const SizedBox(height: 24),
            Row(
              mainAxisAlignment: MainAxisAlignment.spaceBetween,
              children: [
                const Text(
                  'Bills by date',
                  style: TextStyle(fontSize: 18, fontWeight: FontWeight.bold),
                ),
                Text(
                  '${bills.length} total',
                  style: TextStyle(fontSize: 12, color: Colors.grey[600]),
                ),
              ],
            ),
            const SizedBox(height: 12),
            if (_isLoading)
              const Padding(
                padding: EdgeInsets.symmetric(vertical: 40),
                child: Center(child: CircularProgressIndicator()),
              )
            else if (summaries.isEmpty)
              _buildEmptyState()
            else
              ...summaries.map(_buildDayGroup),
          ],
        ),
      ),
    );
  }

  Widget _buildPeriodSelector() {
    return Align(
      alignment: Alignment.centerLeft,
      child: DropdownButton<BillingHistoryPeriod>(
        value: _period,
        onChanged: _selectPeriod,
        items: const [
          DropdownMenuItem(
            value: BillingHistoryPeriod.today,
            child: Text('Today'),
          ),
          DropdownMenuItem(
            value: BillingHistoryPeriod.yesterday,
            child: Text('Yesterday'),
          ),
          DropdownMenuItem(
            value: BillingHistoryPeriod.thisWeek,
            child: Text('This week'),
          ),
          DropdownMenuItem(
            value: BillingHistoryPeriod.thisMonth,
            child: Text('This month'),
          ),
          DropdownMenuItem(
            value: BillingHistoryPeriod.custom,
            child: Text('Custom range'),
          ),
        ],
      ),
    );
  }

  Widget _buildSummaryCard(List<DailyBillingSummary> summaries) {
    final bills = summaries.fold<int>(
      0,
      (sum, summary) => sum + summary.bills.length,
    );
    final sales = summaries.fold<double>(
      0,
      (sum, summary) => sum + summary.totalSales,
    );
    final collected = summaries.fold<double>(
      0,
      (sum, summary) => sum + summary.amountCollected,
    );
    final due = summaries.fold<double>(
      0,
      (sum, summary) => sum + summary.outstandingDue,
    );

    return Container(
      padding: const EdgeInsets.symmetric(vertical: 16, horizontal: 8),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(16),
        border: Border.all(color: const Color(0xFFE5E7EB)),
      ),
      child: Row(
        children: [
          _buildSummaryItem('Bills', '$bills'),
          _buildDivider(),
          _buildSummaryItem('Sales', '₹${sales.toStringAsFixed(2)}'),
          _buildDivider(),
          _buildSummaryItem(
            'Collected',
            '₹${collected.toStringAsFixed(2)}',
            valueColor: Colors.green[700],
          ),
          _buildDivider(),
          _buildSummaryItem(
            'Due',
            '₹${due.toStringAsFixed(2)}',
            valueColor: Colors.red,
          ),
        ],
      ),
    );
  }

  Widget _buildDayGroup(DailyBillingSummary summary) {
    return Padding(
      padding: const EdgeInsets.only(bottom: 16),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            DateFormat('EEEE, d MMM yyyy').format(summary.date),
            style: const TextStyle(fontWeight: FontWeight.w700, fontSize: 14),
          ),
          const SizedBox(height: 8),
          _buildDailyTotals(summary),
          const SizedBox(height: 10),
          ...summary.bills.map(
            (transaction) => TransactionCard(transaction: transaction),
          ),
        ],
      ),
    );
  }

  Widget _buildDailyTotals(DailyBillingSummary summary) {
    return Container(
      width: double.infinity,
      padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 10),
      decoration: BoxDecoration(
        color: const Color(0xFFF8FAFC),
        borderRadius: BorderRadius.circular(10),
        border: Border.all(color: const Color(0xFFE5E7EB)),
      ),
      child: Wrap(
        alignment: WrapAlignment.spaceBetween,
        runSpacing: 6,
        children: [
          _dailyAmount('Sales', summary.totalSales),
          _dailyAmount('Collected', summary.amountCollected),
          _dailyAmount('Outstanding', summary.outstandingDue),
        ],
      ),
    );
  }

  Widget _dailyAmount(String label, double amount) {
    return Text(
      '$label ₹${amount.toStringAsFixed(2)}',
      style: TextStyle(fontSize: 11, color: Colors.grey[700]),
    );
  }

  Widget _buildSummaryItem(String label, String value, {Color? valueColor}) {
    return Expanded(
      child: Column(
        children: [
          Text(
            label.toUpperCase(),
            style: TextStyle(
              fontSize: 9,
              fontWeight: FontWeight.w600,
              letterSpacing: 0.6,
              color: Colors.grey[500],
            ),
          ),
          const SizedBox(height: 6),
          FittedBox(
            fit: BoxFit.scaleDown,
            child: Text(
              value,
              style: TextStyle(
                fontSize: 14,
                fontWeight: FontWeight.w800,
                color: valueColor ?? Colors.black87,
              ),
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildDivider() {
    return Container(
      width: 1,
      height: 36,
      color: const Color(0xFFE5E7EB),
      margin: const EdgeInsets.symmetric(horizontal: 3),
    );
  }

  Widget _buildWarning(String message, {bool isError = false}) {
    final color = isError ? Colors.red[700]! : Colors.orange[900]!;
    return Container(
      width: double.infinity,
      margin: const EdgeInsets.only(bottom: 12),
      padding: const EdgeInsets.all(12),
      decoration: BoxDecoration(
        color: color.withValues(alpha: 0.08),
        borderRadius: BorderRadius.circular(10),
      ),
      child: Text(message, style: TextStyle(color: color, fontSize: 12)),
    );
  }

  Widget _buildEmptyState() {
    return Container(
      padding: const EdgeInsets.symmetric(vertical: 40, horizontal: 24),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(16),
        border: Border.all(color: const Color(0xFFE5E7EB)),
      ),
      child: Column(
        children: [
          Container(
            width: 64,
            height: 64,
            decoration: BoxDecoration(
              color: Colors.grey[100],
              shape: BoxShape.circle,
            ),
            alignment: Alignment.center,
            child: Icon(Icons.receipt_long, size: 30, color: Colors.grey[400]),
          ),
          const SizedBox(height: 16),
          const Text(
            'No bills or collections for this period',
            style: TextStyle(fontWeight: FontWeight.bold, fontSize: 16),
          ),
        ],
      ),
    );
  }
}
