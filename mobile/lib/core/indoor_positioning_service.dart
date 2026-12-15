import 'dart:async';
import 'dart:math' as math;
import 'package:flutter_compass/flutter_compass.dart';
import 'package:geolocator/geolocator.dart';
import 'package:maplibre_gl/maplibre_gl.dart';
import 'package:pedometer/pedometer.dart';

class VenueAnchor {
  const VenueAnchor({
    required this.originLat,
    required this.originLng,
    this.hallRotationDeg = 0.0,
    this.hallWidthMeters = 100.0,
    this.hallDepthMeters = 60.0,
  });

  final double originLat;
  final double originLng;
  final double hallRotationDeg;
  final double hallWidthMeters;
  final double hallDepthMeters;
}

class AisleSegment {
  const AisleSegment(this.x1, this.y1, this.x2, this.y2);
  final double x1;
  final double y1;
  final double x2;
  final double y2;
}

class UserPose {
  const UserPose({
    required this.x,
    required this.y,
    required this.headingDeg,
    required this.source,
    this.gpsAccuracyMeters,
  });

  final double x;
  final double y;
  final double headingDeg;
  final String source; // 'gps' | 'pdr' | 'qr'
  final double? gpsAccuracyMeters;

  LatLng toGeoJsonLatLng() {
    const meterToDeg = 0.000009;
    return LatLng(y * meterToDeg, x * meterToDeg);
  }
}

/// Fuses GPS (anchored to VenueAnchor), Map-Matching (snap-to-aisle),
/// Compass Heading, Pedometer Dead Reckoning (0.72m/step), and QR anchors.
class IndoorPositioningService {
  IndoorPositioningService({
    this.anchor = const VenueAnchor(
      // Default demo anchor (update to your test courtyard/hall coordinates)
      originLat: 11.1085,
      originLng: 77.3411,
      hallRotationDeg: 0.0,
    ),
  });

  final VenueAnchor anchor;
  final _poseController = StreamController<UserPose>.broadcast();

  Stream<UserPose> get poseStream => _poseController.stream;

  UserPose _currentPose = const UserPose(
    x: 50.0,
    y: 2.0,
    headingDeg: 0.0,
    source: 'qr',
  );

  UserPose get currentPose => _currentPose;

  StreamSubscription<Position>? _gpsSub;
  StreamSubscription<CompassEvent>? _compassSub;
  StreamSubscription<StepCount>? _stepSub;
  int? _lastStepCount;

  // Walkable Fut-Bix aisle segments for snap-to-aisle map matching
  static const List<AisleSegment> _aisles = [
    AisleSegment(50, 2, 50, 55), // Central Boulevard
    AisleSegment(12, 4, 90, 4), // Registration Promenade
    AisleSegment(12, 15, 78, 15), // Aisle 1
    AisleSegment(12, 30, 78, 30), // Aisle 2
    AisleSegment(10, 45, 90, 45), // Aisle 3
    AisleSegment(35, 15, 35, 45), // West Connector
    AisleSegment(65, 15, 65, 45), // East Connector
  ];

  Future<void> start() async {
    final perm = await Geolocator.checkPermission();
    if (perm == LocationPermission.denied) {
      await Geolocator.requestPermission();
    }

    _compassSub = FlutterCompass.events?.listen((event) {
      final h = event.heading;
      if (h == null) return;
      _currentPose = UserPose(
        x: _currentPose.x,
        y: _currentPose.y,
        headingDeg: (h + 360) % 360,
        source: _currentPose.source,
        gpsAccuracyMeters: _currentPose.gpsAccuracyMeters,
      );
      _poseController.add(_currentPose);
    });

    _gpsSub = Geolocator.getPositionStream(
      locationSettings: const LocationSettings(
        accuracy: LocationAccuracy.bestForNavigation,
        distanceFilter: 1,
      ),
    ).listen((pos) {
      // Only trust GPS if accuracy is <= 8m; otherwise PDR takes over indoors
      if (pos.accuracy > 8.0) return;

      final raw = _gpsToHallMeters(pos.latitude, pos.longitude);
      final snapped = _snapToNearestAisle(raw.$1, raw.$2);
      _currentPose = UserPose(
        x: snapped.$1,
        y: snapped.$2,
        headingDeg: _currentPose.headingDeg,
        source: 'gps',
        gpsAccuracyMeters: pos.accuracy,
      );
      _poseController.add(_currentPose);
    });

    _stepSub = Pedometer.stepCountStream.listen((stepEvent) {
      if (_lastStepCount == null) {
        _lastStepCount = stepEvent.steps;
        return;
      }
      final delta = stepEvent.steps - _lastStepCount!;
      _lastStepCount = stepEvent.steps;
      if (delta <= 0 || delta > 10) return;
      _advancePdr(delta * 0.72);
    });
  }

  /// Convert real-world GPS (lat, lng) into rotated hall meters (x, y).
  (double, double) _gpsToHallMeters(double lat, double lng) {
    const metersPerDegLat = 111320.0;
    final metersPerDegLng = 111320.0 * math.cos(anchor.originLat * math.pi / 180.0);

    final dxWorld = (lng - anchor.originLng) * metersPerDegLng;
    final dyWorld = (lat - anchor.originLat) * metersPerDegLat;

    final rad = -anchor.hallRotationDeg * math.pi / 180.0;
    final x = dxWorld * math.cos(rad) - dyWorld * math.sin(rad);
    final y = dxWorld * math.sin(rad) + dyWorld * math.cos(rad);
    return (
      x.clamp(0.0, anchor.hallWidthMeters),
      y.clamp(0.0, anchor.hallDepthMeters),
    );
  }

  /// Project (x, y) onto the closest walkable aisle segment so the user never walks through booths.
  (double, double) _snapToNearestAisle(double x, double y) {
    double bestX = x;
    double bestY = y;
    double bestDist = double.infinity;

    for (final seg in _aisles) {
      final vx = seg.x2 - seg.x1;
      final vy = seg.y2 - seg.y1;
      final lenSq = vx * vx + vy * vy;
      if (lenSq == 0) continue;
      final t = (((x - seg.x1) * vx + (y - seg.y1) * vy) / lenSq).clamp(0.0, 1.0);
      final px = seg.x1 + t * vx;
      final py = seg.y1 + t * vy;
      final d = math.sqrt((x - px) * (x - px) + (y - py) * (y - py));
      if (d < bestDist) {
        bestDist = d;
        bestX = px;
        bestY = py;
      }
    }
    return (bestX, bestY);
  }

  void _advancePdr(double distanceMeters) {
    final rad = _currentPose.headingDeg * math.pi / 180.0;
    final nextX = _currentPose.x + distanceMeters * math.sin(rad);
    final nextY = _currentPose.y + distanceMeters * math.cos(rad);
    final snapped = _snapToNearestAisle(
      nextX.clamp(0.0, anchor.hallWidthMeters),
      nextY.clamp(0.0, anchor.hallDepthMeters),
    );
    _currentPose = UserPose(
      x: snapped.$1,
      y: snapped.$2,
      headingDeg: _currentPose.headingDeg,
      source: 'pdr',
    );
    _poseController.add(_currentPose);
  }

  /// Instant 1-tap recalibration when scanning a booth QR code.
  void setExactLocation(double x, double y) {
    final snapped = _snapToNearestAisle(x, y);
    _currentPose = UserPose(
      x: snapped.$1,
      y: snapped.$2,
      headingDeg: _currentPose.headingDeg,
      source: 'qr',
    );
    _poseController.add(_currentPose);
  }

  /// Desk/indoor testing helper: advances 1 step (0.72m) along current compass heading.
  void simulateStep() => _advancePdr(0.72);

  /// Finds the nearest Fut-Bix navigation graph node ID to the user's current pose.
  String nearestGraphNodeId() {
    // Snap to closest aisle spine node for dynamic A* rerouting
    if (_currentPose.y < 9) return 'cb_4';
    if (_currentPose.y < 22) return 'cb_15';
    if (_currentPose.y < 37) return 'cb_30';
    if (_currentPose.y < 50) return 'cb_45';
    return 'cb_55';
  }

  void dispose() {
    _gpsSub?.cancel();
    _compassSub?.cancel();
    _stepSub?.cancel();
    _poseController.close();
  }
}
