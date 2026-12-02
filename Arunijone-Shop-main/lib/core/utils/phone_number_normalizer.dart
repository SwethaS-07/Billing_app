String normalizePhoneNumber(String value) {
  return value.replaceAll(RegExp(r'\D'), '');
}

bool isValidNormalizedPhoneNumber(String value) {
  final digits = value.replaceAll(RegExp(r'\D'), '');
  return digits.length >= 5 && digits.length <= 15;
}
