import 'package:flutter/foundation.dart';

class ApiConfig {
  static const String _configuredBaseUrl = String.fromEnvironment(
    'API_BASE_URL',
  );

  static String get baseUrl {
    final configured = _configuredBaseUrl.trim();
    final defaultUrl =
        !kIsWeb && defaultTargetPlatform == TargetPlatform.android
        ? 'http://10.0.2.2:4000'
        : 'http://localhost:4000';
    return (configured.isEmpty ? defaultUrl : configured).replaceFirst(
      RegExp(r'/+$'),
      '',
    );
  }

  static String get publicApiBaseUrl => '$baseUrl/api/v1/public/';

  static String resolveMediaUrl(String mediaUrl) {
    final imageUri = Uri.tryParse(mediaUrl);
    final apiUri = Uri.tryParse(baseUrl);
    if (imageUri == null ||
        apiUri == null ||
        (imageUri.host != 'localhost' && imageUri.host != '127.0.0.1')) {
      return mediaUrl;
    }

    return imageUri
        .replace(
          scheme: apiUri.scheme,
          host: apiUri.host,
          port: imageUri.hasPort
              ? imageUri.port
              : (apiUri.hasPort ? apiUri.port : null),
        )
        .toString();
  }
}
