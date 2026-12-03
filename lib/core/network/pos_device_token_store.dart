import 'package:flutter_secure_storage/flutter_secure_storage.dart';

abstract interface class PosDeviceTokenReader {
  Future<String?> read();
}

class PosDeviceTokenStore implements PosDeviceTokenReader {
  static const _tokenKey = 'pos_device_token';

  final FlutterSecureStorage _storage;

  const PosDeviceTokenStore() : _storage = const FlutterSecureStorage();

  @override
  Future<String?> read() => _storage.read(key: _tokenKey);

  Future<void> save(String token) =>
      _storage.write(key: _tokenKey, value: token);

  Future<void> clear() => _storage.delete(key: _tokenKey);
}
