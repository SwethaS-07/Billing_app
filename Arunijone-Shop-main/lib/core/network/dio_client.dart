import 'package:flutter/foundation.dart';
import 'package:dio/dio.dart';

import '../../config/api_config.dart';

Dio createDioClient() {
  final dio = Dio(
    BaseOptions(
      baseUrl: ApiConfig.publicApiBaseUrl,
      connectTimeout: const Duration(seconds: 10),
      receiveTimeout: const Duration(seconds: 15),
      sendTimeout: const Duration(seconds: 10),
      headers: const {'Accept': 'application/json'},
      responseType: ResponseType.json,
    ),
  );

  debugPrint('[Dio] API base URL: ${ApiConfig.baseUrl}');
  dio.interceptors.add(
    InterceptorsWrapper(
      onRequest: (options, handler) {
        final uri = options.uri;
        debugPrint('[Dio] --> ${options.method} ${uri.host}${uri.path}');
        handler.next(options);
      },
      onError: (error, handler) {
        final uri = error.requestOptions.uri;
        debugPrint(
          '[Dio] ${error.type.name} ${uri.host}${uri.path}: '
          '${error.message ?? ''}',
        );
        handler.next(error);
      },
    ),
  );
  return dio;
}
