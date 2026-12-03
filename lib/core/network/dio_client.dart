import 'package:dio/dio.dart';

import '../../config/api_config.dart';

Dio createDioClient() {
  return Dio(
    BaseOptions(
      baseUrl: ApiConfig.publicApiBaseUrl,
      connectTimeout: const Duration(seconds: 10),
      receiveTimeout: const Duration(seconds: 15),
      sendTimeout: const Duration(seconds: 10),
      headers: const {'Accept': 'application/json'},
      responseType: ResponseType.json,
    ),
  );
}
