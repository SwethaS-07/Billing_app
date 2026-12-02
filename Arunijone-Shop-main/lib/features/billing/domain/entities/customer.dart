import 'package:equatable/equatable.dart';

class Customer extends Equatable {
  final String id;
  final String name;
  final String phone;
  final double dueAmount;
  final int? backendId;

  const Customer({
    required this.id,
    required this.name,
    required this.phone,
    this.dueAmount = 0.0,
    this.backendId,
  });

  Customer copyWith({
    String? id,
    String? name,
    String? phone,
    double? dueAmount,
    int? backendId,
  }) {
    return Customer(
      id: id ?? this.id,
      name: name ?? this.name,
      phone: phone ?? this.phone,
      dueAmount: dueAmount ?? this.dueAmount,
      backendId: backendId ?? this.backendId,
    );
  }

  @override
  List<Object?> get props => [id, name, phone, dueAmount, backendId];
}
