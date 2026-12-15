import 'dart:async';
import 'dart:math' as math;
import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';
import 'package:maplibre_gl/maplibre_gl.dart';
import '../../core/api_client.dart';
import '../../core/indoor_positioning_service.dart';
import '../../data/futbix_demo.dart';

enum MobileMapMode { twin3d, cadBlueprint, satellite }

class MapTwinScreen extends StatefulWidget {
  const MapTwinScreen({super.key, this.initialTourBoothIds});

  final List<String>? initialTourBoothIds;

  @override
  State<MapTwinScreen> createState() => _MapTwinScreenState();
}

class _MapTwinScreenState extends State<MapTwinScreen> {
  final _api = ApiClient();
  final _positioning = IndoorPositioningService();
  final _searchCtrl = TextEditingController();
  final _transformCtrl = TransformationController();
  MapLibreMapController? _mapController;

  static const _inlineStyleJson = '''
  {
    "version": 8,
    "sources": {
      "esri-satellite": {
        "type": "raster",
        "tiles": ["https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}"],
        "tileSize": 256
      }
    },
    "layers": [
      {
        "id": "background",
        "type": "background",
        "paint": { "background-color": "#0F172A" }
      },
      {
        "id": "satellite-base",
        "type": "raster",
        "source": "esri-satellite"
      }
    ]
  }
  ''';

  Future<void> _onMapLibreStyleLoaded() async {
    final controller = _mapController;
    if (controller == null) return;
    try {
      final geojson = await _api.fetchBoothsGeoJson('futbix-2026');
      await controller.addSource('booths', GeojsonSourceProperties(data: geojson));
      await controller.addFillExtrusionLayer(
        'booths',
        'booths-3d',
        const FillExtrusionLayerProperties(
          fillExtrusionColor: ['get', 'color'],
          fillExtrusionHeight: ['get', 'height'],
          fillExtrusionBase: 0,
          fillExtrusionOpacity: 0.92,
        ),
      );
      await controller.addLineLayer(
        'booths',
        'booths-outline',
        const LineLayerProperties(lineColor: '#E2E8F0', lineWidth: 1.2),
      );
    } catch (_) {
      // Keep base map alive even if network tiles or layers fail offline
    }
  }

  StreamSubscription<UserPose>? _poseSub;
  UserPose _pose = const UserPose(x: 50, y: 2, headingDeg: 0, source: 'qr');
  MobileMapMode _mode = MobileMapMode.twin3d;
  DemoBooth? _selectedBooth;
  ComputedDemoRoute? _activeRoute;
  String _searchQuery = '';
  int _currentBoothIndex = 0;

  // Store canvas layout metrics for accurate tap hit-testing
  double _lastScale = 1.0;
  double _lastOx = 0.0;
  double _lastOy = 0.0;

  @override
  void initState() {
    super.initState();
    _positioning.start();
    _poseSub = _positioning.poseStream.listen((pose) {
      if (!mounted) return;
      setState(() => _pose = pose);
    });
    if (widget.initialTourBoothIds != null && widget.initialTourBoothIds!.isNotEmpty) {
      final first = FutBixDemo.booths.firstWhere(
        (b) => b.id == widget.initialTourBoothIds!.first,
        orElse: () => FutBixDemo.booths.first,
      );
      _navigateToBooth(first);
    }
  }

  @override
  void dispose() {
    _poseSub?.cancel();
    _positioning.dispose();
    _searchCtrl.dispose();
    _transformCtrl.dispose();
    super.dispose();
  }

  void _navigateToBooth(DemoBooth booth) {
    final route = FutBixDemo.computeRouteToPoint(
      _pose.x,
      _pose.y,
      booth.doorX,
      booth.doorY,
      'Booth ${booth.id} (${booth.companyName})',
    );
    setState(() {
      _selectedBooth = booth;
      _activeRoute = route;
    });
  }

  void _navigateToFacility(String label, double x, double y) {
    final route = FutBixDemo.computeRouteToPoint(_pose.x, _pose.y, x, y, label);
    setState(() {
      _selectedBooth = null;
      _activeRoute = route;
    });
  }

  void _stepToBooth(int delta) {
    final nextIdx = (_currentBoothIndex + delta) % FutBixDemo.booths.length;
    final safeIdx = nextIdx < 0 ? FutBixDemo.booths.length - 1 : nextIdx;
    final booth = FutBixDemo.booths[safeIdx];
    setState(() => _currentBoothIndex = safeIdx);
    _navigateToBooth(booth);
  }

  void _handleMapTap(TapUpDetails details) {
    if (_lastScale <= 0) return;
    final local = details.localPosition;
    final mx = (local.dx - _lastOx) / _lastScale;
    final my = FutBixDemo.hallDepth - (local.dy - _lastOy) / _lastScale;

    for (final b in FutBixDemo.booths) {
      if (mx >= b.minX && mx <= b.maxX && my >= b.minY && my <= b.maxY) {
        setState(() => _selectedBooth = b);
        _showBoothSheet(b);
        return;
      }
    }
  }

  void _showBoothSheet(DemoBooth booth) {
    showModalBottomSheet<void>(
      context: context,
      backgroundColor: const Color(0xFF0F172A),
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(20)),
      ),
      builder: (ctx) => Padding(
        padding: const EdgeInsets.all(20),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              children: [
                Container(
                  padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
                  decoration: BoxDecoration(
                    color: booth.color,
                    borderRadius: BorderRadius.circular(8),
                  ),
                  child: Text(
                    booth.id,
                    style: const TextStyle(
                      color: Color(0xFF020617),
                      fontWeight: FontWeight.bold,
                    ),
                  ),
                ),
                const SizedBox(width: 8),
                Chip(label: Text(booth.status, style: const TextStyle(fontSize: 11))),
                const Spacer(),
                Text(booth.tier, style: const TextStyle(color: Colors.white60, fontSize: 12)),
              ],
            ),
            const SizedBox(height: 10),
            Text(
              booth.companyName,
              style: const TextStyle(fontSize: 20, fontWeight: FontWeight.bold, color: Colors.white),
            ),
            Text(booth.category, style: TextStyle(color: booth.color, fontSize: 13)),
            const SizedBox(height: 8),
            Text(booth.tagline, style: const TextStyle(color: Colors.white70, fontSize: 13)),
            const SizedBox(height: 12),
            Wrap(
              spacing: 6,
              children: booth.products
                  .map((p) => Chip(label: Text(p, style: const TextStyle(fontSize: 11))))
                  .toList(),
            ),
            const SizedBox(height: 16),
            SizedBox(
              width: double.infinity,
              child: ElevatedButton.icon(
                onPressed: () {
                  Navigator.pop(ctx);
                  _navigateToBooth(booth);
                },
                style: ElevatedButton.styleFrom(
                  backgroundColor: const Color(0xFF06B6D4),
                  foregroundColor: const Color(0xFF020617),
                  padding: const EdgeInsets.symmetric(vertical: 14),
                ),
                icon: const Icon(Icons.navigation),
                label: const Text('Navigate Here', style: TextStyle(fontWeight: FontWeight.bold)),
              ),
            ),
          ],
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final searchMatches = _searchQuery.trim().isEmpty
        ? <DemoBooth>[]
        : FutBixDemo.booths
            .where((b) =>
                b.companyName.toLowerCase().contains(_searchQuery.toLowerCase()) ||
                b.id.toLowerCase().contains(_searchQuery.toLowerCase()) ||
                b.category.toLowerCase().contains(_searchQuery.toLowerCase()))
            .take(5)
            .toList();

    return Scaffold(
      backgroundColor: _mode == MobileMapMode.twin3d
          ? const Color(0xFFE2E8F0)
          : const Color(0xFF0A192F),
      appBar: AppBar(
        title: Text(
          _selectedBooth != null
              ? '${_selectedBooth!.id} · ${_selectedBooth!.companyName}'
              : 'Fut-Bix Expo 2026 · (${_pose.x.toInt()}m, ${_pose.y.toInt()}m)',
          style: const TextStyle(fontSize: 14),
        ),
        actions: [
          IconButton(
            tooltip: 'Scan Booth QR',
            icon: const Icon(Icons.qr_code_scanner),
            onPressed: () async {
              final scanned = await context.push<String>('/scan');
              if (scanned != null) {
                final hit = FutBixDemo.booths.firstWhere(
                  (b) => b.id.toUpperCase() == scanned.toUpperCase(),
                  orElse: () => FutBixDemo.booths.first,
                );
                _positioning.setExactLocation(hit.doorX, hit.doorY);
                _navigateToBooth(hit);
              }
            },
          ),
        ],
      ),
      body: Stack(
        children: [
          if (_mode == MobileMapMode.satellite)
            MapLibreMap(
              styleString: _inlineStyleJson,
              initialCameraPosition: CameraPosition(
                target: _pose.toGeoJsonLatLng(),
                zoom: 19.2,
                tilt: 52.0,
                bearing: -20.0,
              ),
              onMapCreated: (c) => _mapController = c,
              onStyleLoadedCallback: _onMapLibreStyleLoaded,
            )
          else
            // Always-visible, pinch-zoomable interactive 3D/CAD Hall Twin
            LayoutBuilder(
            builder: (context, constraints) {
              const pad = 16.0;
              final scale = math.min(
                (constraints.maxWidth - pad * 2) / FutBixDemo.hallWidth,
                (constraints.maxHeight - 180) / FutBixDemo.hallDepth,
              ).clamp(2.5, 20.0);
              final ox = (constraints.maxWidth - FutBixDemo.hallWidth * scale) / 2;
              final oy = (constraints.maxHeight - FutBixDemo.hallDepth * scale) / 2 + 24;
              _lastScale = scale;
              _lastOx = ox;
              _lastOy = oy;

              return InteractiveViewer(
                transformationController: _transformCtrl,
                minScale: 0.8,
                maxScale: 4.5,
                boundaryMargin: const EdgeInsets.all(80),
                child: GestureDetector(
                  onTapUp: _handleMapTap,
                  child: CustomPaint(
                    size: Size(constraints.maxWidth, constraints.maxHeight),
                    painter: _VenueTwinPainter(
                      mode: _mode,
                      scale: scale,
                      ox: ox,
                      oy: oy,
                      selectedBoothId: _selectedBooth?.id,
                      route: _activeRoute,
                      pose: _pose,
                    ),
                  ),
                ),
              );
            },
          ),

          // Top Search + Facility Quick-Pills + Mode Switcher
          Positioned(
            top: 8,
            left: 12,
            right: 12,
            child: Column(
              children: [
                Container(
                  decoration: BoxDecoration(
                    color: const Color(0xFF0F172A).withValues(alpha: 0.94),
                    borderRadius: BorderRadius.circular(14),
                    border: Border.all(color: const Color(0xFF334155)),
                  ),
                  child: TextField(
                    controller: _searchCtrl,
                    style: const TextStyle(color: Colors.white, fontSize: 13),
                    decoration: InputDecoration(
                      hintText: 'Search booth (A-01, Meridian, AI)...',
                      hintStyle: const TextStyle(color: Colors.white54, fontSize: 13),
                      prefixIcon: const Icon(Icons.search, color: Color(0xFF22D3EE), size: 20),
                      suffixIcon: _searchQuery.isNotEmpty
                          ? IconButton(
                              icon: const Icon(Icons.close, size: 18, color: Colors.white54),
                              onPressed: () {
                                _searchCtrl.clear();
                                setState(() => _searchQuery = '');
                              },
                            )
                          : null,
                      border: InputBorder.none,
                      contentPadding: const EdgeInsets.symmetric(vertical: 12),
                    ),
                    onChanged: (v) => setState(() => _searchQuery = v),
                  ),
                ),
                if (searchMatches.isNotEmpty)
                  Container(
                    margin: const EdgeInsets.only(top: 4),
                    decoration: BoxDecoration(
                      color: const Color(0xFF0F172A),
                      borderRadius: BorderRadius.circular(12),
                      border: Border.all(color: const Color(0xFF334155)),
                    ),
                    child: Column(
                      children: searchMatches
                          .map(
                            (b) => ListTile(
                              dense: true,
                              title: Text(b.companyName, style: const TextStyle(fontSize: 13)),
                              subtitle: Text(b.category, style: const TextStyle(fontSize: 11)),
                              trailing: Text(b.id, style: const TextStyle(color: Color(0xFF22D3EE), fontWeight: FontWeight.bold)),
                              onTap: () {
                                _searchCtrl.clear();
                                setState(() => _searchQuery = '');
                                _navigateToBooth(b);
                              },
                            ),
                          )
                          .toList(),
                    ),
                  ),
                const SizedBox(height: 6),
                SingleChildScrollView(
                  scrollDirection: Axis.horizontal,
                  child: Row(
                    children: [
                      _facilityChip('☕ Café', () => _navigateToFacility('Food Court & Café', 10, 54)),
                      _facilityChip('🚻 Restrooms', () => _navigateToFacility('Restrooms', 90, 54)),
                      _facilityChip('🚪 Main Gate', () => _navigateToFacility('Main Gate', 50, 2)),
                      _facilityChip('🏥 Medical', () => _navigateToFacility('Help Desk & Medical', 90, 6)),
                      _facilityChip('🎤 Stage', () => _navigateToFacility('Main Keynote Stage', 50, 55)),
                    ],
                  ),
                ),
                const SizedBox(height: 6),
                Container(
                  decoration: BoxDecoration(
                    color: const Color(0xFF0F172A),
                    borderRadius: BorderRadius.circular(24),
                  ),
                  child: SegmentedButton<MobileMapMode>(
                    style: SegmentedButton.styleFrom(
                      backgroundColor: const Color(0xFF0F172A),
                      foregroundColor: Colors.white70,
                      selectedBackgroundColor: const Color(0xFF06B6D4),
                      selectedForegroundColor: const Color(0xFF020617),
                    ),
                    segments: const [
                      ButtonSegment(value: MobileMapMode.twin3d, label: Text('3D Hall')),
                      ButtonSegment(value: MobileMapMode.cadBlueprint, label: Text('CAD')),
                      ButtonSegment(value: MobileMapMode.satellite, label: Text('Satellite')),
                    ],
                    selected: {_mode},
                    onSelectionChanged: (s) => setState(() => _mode = s.first),
                  ),
                ),
              ],
            ),
          ),

          // Active Route Banner (Bottom-Left, clear of Simulate Step FAB)
          if (_activeRoute != null)
            Positioned(
              left: 12,
              bottom: 78,
              right: 186,
              child: Container(
                padding: const EdgeInsets.all(10),
                decoration: BoxDecoration(
                  color: const Color(0xFF0F172A).withValues(alpha: 0.94),
                  borderRadius: BorderRadius.circular(14),
                  border: Border.all(color: const Color(0xFF06B6D4)),
                ),
                child: Row(
                  children: [
                    const Icon(Icons.directions_walk, color: Color(0xFF22D3EE), size: 18),
                    const SizedBox(width: 8),
                    Expanded(
                      child: Text(
                        '${_activeRoute!.totalMeters}m · ~${_activeRoute!.walkSeconds}s\n${_activeRoute!.steps.last}',
                        style: const TextStyle(color: Colors.white, fontSize: 11),
                      ),
                    ),
                    IconButton(
                      icon: const Icon(Icons.close, size: 16, color: Colors.white54),
                      onPressed: () => setState(() => _activeRoute = null),
                    ),
                  ],
                ),
              ),
            ),

          // Prev / Next Booth Stepping (Bottom-Left)
          Positioned(
            left: 12,
            bottom: 16,
            child: Row(
              children: [
                FloatingActionButton.small(
                  heroTag: 'prev-b',
                  onPressed: () => _stepToBooth(-1),
                  child: const Icon(Icons.chevron_left),
                ),
                const SizedBox(width: 8),
                FloatingActionButton.small(
                  heroTag: 'next-b',
                  onPressed: () => _stepToBooth(1),
                  child: const Icon(Icons.chevron_right),
                ),
              ],
            ),
          ),

          // Simulate Step + Reset View (Bottom-Right)
          Positioned(
            right: 12,
            bottom: 16,
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.end,
              children: [
                FloatingActionButton.extended(
                  heroTag: 'sim-step',
                  onPressed: _positioning.simulateStep,
                  backgroundColor: const Color(0xFF06B6D4),
                  foregroundColor: const Color(0xFF020617),
                  icon: const Icon(Icons.directions_walk),
                  label: const Text('Simulate Step'),
                ),
                const SizedBox(height: 8),
                FloatingActionButton.small(
                  heroTag: 'reset-zoom',
                  onPressed: () => _transformCtrl.value = Matrix4.identity(),
                  tooltip: 'Reset Zoom',
                  child: const Icon(Icons.center_focus_strong),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }

  Widget _facilityChip(String label, VoidCallback onTap) {
    return Padding(
      padding: const EdgeInsets.only(right: 6),
      child: ActionChip(
        label: Text(label, style: const TextStyle(fontSize: 11, color: Colors.white)),
        backgroundColor: const Color(0xFF0F172A),
        side: const BorderSide(color: Color(0xFF38BDF8)),
        onPressed: onTap,
      ),
    );
  }
}

class _VenueTwinPainter extends CustomPainter {
  _VenueTwinPainter({
    required this.mode,
    required this.scale,
    required this.ox,
    required this.oy,
    required this.selectedBoothId,
    required this.route,
    required this.pose,
  });

  final MobileMapMode mode;
  final double scale;
  final double ox;
  final double oy;
  final String? selectedBoothId;
  final ComputedDemoRoute? route;
  final UserPose pose;

  Offset _toPx(double mx, double my) =>
      Offset(ox + mx * scale, oy + (FutBixDemo.hallDepth - my) * scale);

  @override
  void paint(Canvas canvas, Size size) {
    final isCad = mode == MobileMapMode.cadBlueprint;

    // Hall Floor
    final hallRect = Rect.fromLTWH(
      ox,
      oy,
      FutBixDemo.hallWidth * scale,
      FutBixDemo.hallDepth * scale,
    );
    canvas.drawRect(
      hallRect,
      Paint()..color = isCad ? const Color(0xFF0A192F) : const Color(0xFFF8FAFC),
    );

    // 5m Grid
    final gridPaint = Paint()
      ..color = isCad
          ? const Color(0xFF38BDF8).withValues(alpha: 0.2)
          : const Color(0xFFCBD5E1).withValues(alpha: 0.65)
      ..strokeWidth = 0.8;
    for (var x = 0; x <= 100; x += 5) {
      canvas.drawLine(_toPx(x.toDouble(), 0), _toPx(x.toDouble(), 60), gridPaint);
    }
    for (var y = 0; y <= 60; y += 5) {
      canvas.drawLine(_toPx(0, y.toDouble()), _toPx(100, y.toDouble()), gridPaint);
    }

    // Walkable Avenues (Central Boulevard + Cross Aisles)
    final aislePaint = Paint()
      ..color = isCad
          ? const Color(0xFF38BDF8).withValues(alpha: 0.08)
          : const Color(0xFF334155);
    canvas.drawRect(
      Rect.fromPoints(_toPx(47, 58), _toPx(53, 2)),
      aislePaint,
    );
    for (final ay in [4.0, 15.0, 30.0, 45.0]) {
      canvas.drawRect(
        Rect.fromPoints(_toPx(4, ay + 2), _toPx(96, ay - 2)),
        aislePaint,
      );
    }

    // Hall Border
    canvas.drawRect(
      hallRect,
      Paint()
        ..color = isCad ? const Color(0xFF38BDF8) : const Color(0xFF1E293B)
        ..style = PaintingStyle.stroke
        ..strokeWidth = 2,
    );

    // 2.5D/3D Extruded Booths
    for (final b in FutBixDemo.booths) {
      final isSel = b.id == selectedBoothId;
      final tl = _toPx(b.minX, b.maxY);
      final br = _toPx(b.maxX, b.minY);
      final baseRect = Rect.fromPoints(tl, br);

      if (!isCad) {
        // 3D Extrusion Offset upward-left based on booth heightMeters
        final ext = b.heightMeters * scale * 0.22;
        final topRect = baseRect.shift(Offset(-ext * 0.4, -ext));

        // Shadow/Extrusion Side Wall
        canvas.drawRect(
          baseRect,
          Paint()..color = b.color.withValues(alpha: 0.45),
        );
        // Roof Face
        canvas.drawRect(
          topRect,
          Paint()..color = isSel ? const Color(0xFF22D3EE) : b.color,
        );
        canvas.drawRect(
          topRect,
          Paint()
            ..color = isSel ? Colors.white : const Color(0xFF0F172A)
            ..style = PaintingStyle.stroke
            ..strokeWidth = isSel ? 2.2 : 1.0,
        );
        _drawLabel(canvas, b.id, topRect.center, isSel ? Colors.black : Colors.white, b.tier == 'Sponsor' ? 10 : 7.5);
      } else {
        canvas.drawRect(
          baseRect,
          Paint()..color = isSel ? const Color(0xFF22D3EE).withValues(alpha: 0.35) : const Color(0xFF38BDF8).withValues(alpha: 0.12),
        );
        canvas.drawRect(
          baseRect,
          Paint()
            ..color = isSel ? Colors.white : const Color(0xFF38BDF8)
            ..style = PaintingStyle.stroke
            ..strokeWidth = isSel ? 2.0 : 1.0,
        );
        _drawLabel(canvas, b.id, baseRect.center, Colors.white, 7.5);
      }
    }

    // Facilities
    for (final f in FutBixDemo.facilities) {
      final p = _toPx(f.x, f.y);
      canvas.drawCircle(p, 8, Paint()..color = f.color);
      _drawLabel(canvas, f.badge, p, const Color(0xFF020617), 6.5);
    }

    // Active A* Route
    if (route != null && route!.points.length >= 2) {
      final path = Path();
      final p0 = _toPx(route!.points.first.dx, route!.points.first.dy);
      path.moveTo(p0.dx, p0.dy);
      for (var i = 1; i < route!.points.length; i++) {
        final pt = _toPx(route!.points[i].dx, route!.points[i].dy);
        path.lineTo(pt.dx, pt.dy);
      }
      canvas.drawPath(
        path,
        Paint()
          ..color = const Color(0xFF22D3EE).withValues(alpha: 0.35)
          ..style = PaintingStyle.stroke
          ..strokeWidth = 8
          ..strokeCap = StrokeCap.round
          ..strokeJoin = StrokeJoin.round,
      );
      canvas.drawPath(
        path,
        Paint()
          ..color = const Color(0xFF0284C7)
          ..style = PaintingStyle.stroke
          ..strokeWidth = 3
          ..strokeCap = StrokeCap.round
          ..strokeJoin = StrokeJoin.round,
      );
    }

    // Live User Puck + Accuracy Ring
    final up = _toPx(pose.x, pose.y);
    canvas.drawCircle(up, 15, Paint()..color = const Color(0xFF38BDF8).withValues(alpha: 0.25));
    canvas.drawCircle(up, 6.5, Paint()..color = const Color(0xFF0EA5E9));
    canvas.drawCircle(
      up,
      6.5,
      Paint()
        ..color = Colors.white
        ..style = PaintingStyle.stroke
        ..strokeWidth = 2,
    );
  }

  void _drawLabel(Canvas canvas, String text, Offset center, Color color, double fontSize) {
    final tp = TextPainter(
      text: TextSpan(
        text: text,
        style: TextStyle(color: color, fontSize: fontSize, fontWeight: FontWeight.bold),
      ),
      textDirection: TextDirection.ltr,
    )..layout();
    tp.paint(canvas, center - Offset(tp.width / 2, tp.height / 2));
  }

  @override
  bool shouldRepaint(covariant _VenueTwinPainter oldDelegate) =>
      oldDelegate.mode != mode ||
      oldDelegate.selectedBoothId != selectedBoothId ||
      oldDelegate.route != route ||
      oldDelegate.pose != pose ||
      oldDelegate.scale != scale;
}
