import 'package:dio/dio.dart';
import '../data/futbix_demo.dart';

class ApiClient {
  ApiClient({String baseUrl = 'http://10.0.2.2:8000/api/v1'})
      : dio = Dio(BaseOptions(
          baseUrl: baseUrl,
          connectTimeout: const Duration(seconds: 4),
          receiveTimeout: const Duration(seconds: 6),
        ));

  final Dio dio;

  Future<Map<String, dynamic>> fetchBoothsGeoJson(String eventId) async {
    try {
      final res = await dio.get<Map<String, dynamic>>('/events/$eventId/booths.geojson');
      if (res.data != null && res.data!['features'] != null) {
        return res.data!;
      }
    } catch (_) {
      // Offline / physical phone fallback: return bundled Fut-Bix 2026 GeoJSON
    }
    return FutBixDemo.boothsGeoJson();
  }

  Future<Map<String, dynamic>> fetchEvent(String eventId) async {
    try {
      final res = await dio.get<Map<String, dynamic>>('/events/$eventId');
      return res.data ?? {'id': eventId, 'booths': FutBixDemo.booths.length};
    } catch (_) {
      return {'id': eventId, 'booths': FutBixDemo.booths.length};
    }
  }

  Future<Map<String, dynamic>> computeRoute({
    required String eventId,
    required List<String> stopBoothIds,
    String startNodeId = 'fac_fac-entrance',
  }) async {
    try {
      final res = await dio.post<Map<String, dynamic>>(
        '/route',
        data: {
          'event_id': eventId,
          'start_node_id': startNodeId,
          'stop_booth_ids': stopBoothIds,
        },
      );
      if (res.data != null) return res.data!;
    } catch (_) {}

    final target = FutBixDemo.booths.firstWhere(
      (b) => stopBoothIds.contains(b.id),
      orElse: () => FutBixDemo.booths.first,
    );
    final route = FutBixDemo.computeRouteToPoint(
      50,
      2,
      target.doorX,
      target.doorY,
      'Booth ${target.id}',
    );
    return {
      'totalDistanceMeters': route.totalMeters,
      'estimatedWalkSeconds': route.walkSeconds,
      'coordinates': route.points
          .map((p) => [p.dx * FutBixDemo.meterToDeg, p.dy * FutBixDemo.meterToDeg])
          .toList(),
    };
  }
}
