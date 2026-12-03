import 'package:billing_app/core/utils/phone_number_normalizer.dart';
import 'package:flutter_test/flutter_test.dart';

void main() {
  test('normalizes formatting without inferring a country code', () {
    expect(normalizePhoneNumber(' +1 (234) 567-8900 '), '12345678900');
    expect(normalizePhoneNumber('234 567 8900'), '2345678900');
    expect(normalizePhoneNumber('---'), isEmpty);
  });

  test('validates normalized phone length without guessing country codes', () {
    expect(isValidNormalizedPhoneNumber('12345'), isTrue);
    expect(isValidNormalizedPhoneNumber('123456789012345'), isTrue);
    expect(isValidNormalizedPhoneNumber('1234'), isFalse);
    expect(isValidNormalizedPhoneNumber('1234567890123456'), isFalse);
  });
}
