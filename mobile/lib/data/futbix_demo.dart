import 'dart:math' as math;
import 'package:flutter/material.dart';

class DemoBooth {
  const DemoBooth({
    required this.id,
    required this.zone,
    required this.tier,
    required this.minX,
    required this.minY,
    required this.maxX,
    required this.maxY,
    required this.heightMeters,
    required this.doorX,
    required this.doorY,
    required this.companyName,
    required this.category,
    required this.status,
    required this.tagline,
    required this.products,
    required this.color,
  });

  final String id;
  final String zone;
  final String tier;
  final double minX;
  final double minY;
  final double maxX;
  final double maxY;
  final double heightMeters;
  final double doorX;
  final double doorY;
  final String companyName;
  final String category;
  final String status;
  final String tagline;
  final List<String> products;
  final Color color;

  double get centerX => (minX + maxX) / 2;
  double get centerY => (minY + maxY) / 2;
}

class DemoFacility {
  const DemoFacility({
    required this.id,
    required this.badge,
    required this.name,
    required this.x,
    required this.y,
    required this.color,
  });

  final String id;
  final String badge;
  final String name;
  final double x;
  final double y;
  final Color color;
}

class NavNode {
  const NavNode(this.id, this.x, this.y);
  final String id;
  final double x;
  final double y;
}

class ComputedDemoRoute {
  const ComputedDemoRoute({
    required this.points,
    required this.totalMeters,
    required this.walkSeconds,
    required this.steps,
  });

  final List<Offset> points;
  final double totalMeters;
  final int walkSeconds;
  final List<String> steps;
}

class FutBixDemo {
  static const double hallWidth = 100.0;
  static const double hallDepth = 60.0;
  static const double meterToDeg = 0.000009;

  static const Map<String, Color> categoryColors = {
    'AI & Robotics': Color(0xFF06B6D4),
    'FinTech': Color(0xFF10B981),
    'Cloud & Cybersecurity': Color(0xFF6366F1),
    'CleanTech': Color(0xFF84CC16),
    'SaaS & Enterprise': Color(0xFFF59E0B),
  };

  static const List<DemoFacility> facilities = [
    DemoFacility(id: 'fac-entrance', badge: 'IN', name: 'Main Entrance & Registration', x: 50, y: 2, color: Color(0xFF22D3EE)),
    DemoFacility(id: 'fac-stage', badge: 'STG', name: 'Main Keynote Stage', x: 50, y: 55, color: Color(0xFFA855F7)),
    DemoFacility(id: 'fac-food', badge: 'CAFÉ', name: 'Food Court & Café', x: 10, y: 54, color: Color(0xFFF59E0B)),
    DemoFacility(id: 'fac-restrooms', badge: 'WC', name: 'Restrooms', x: 90, y: 54, color: Color(0xFF38BDF8)),
    DemoFacility(id: 'fac-medical', badge: 'HELP', name: 'Help Desk & Medical', x: 90, y: 6, color: Color(0xFFF43F5E)),
  ];

  static const _seeds = [
    ('NeuroGrid Robotics', 'AI & Robotics', 'Demo Live', 'Autonomous warehouse picking & cobot vision', ['GridArm X4', 'VisionOS SDK']),
    ('SynapseEdge AI', 'AI & Robotics', 'Open', 'Sub-10ms edge inference accelerators', ['EdgeCore NPU', 'TensorMesh']),
    ('PayPulse Global', 'FinTech', 'Open', 'Instant cross-border B2B settlement rails', ['PulsePay API', 'FX Guard']),
    ('VaultZero Security', 'Cloud & Cybersecurity', 'Demo Live', 'Zero-trust identity for hybrid cloud', ['VZ Mesh', 'KeyShield']),
    ('Solaris Microgrid', 'CleanTech', 'Open', 'AI-balanced commercial battery storage', ['SunCell 200', 'GridMind']),
    ('FlowStack CRM', 'SaaS & Enterprise', 'Open', 'Unified revenue ops & deal intelligence', ['FlowCRM', 'DealPulse']),
    ('Kinetix Cobots', 'AI & Robotics', 'Busy', 'Precision force-feedback assembly arms', ['K-Arm 600', 'SafeSense']),
    ('LedgerFlow', 'FinTech', 'Open', 'Automated treasury & real-time audit', ['TreasuryOS', 'AuditSync']),
    ('CipherNet Labs', 'Cloud & Cybersecurity', 'Open', 'Post-quantum TLS & API threat defense', ['PQ-Gate', 'API Sentinel']),
    ('AeroWind Systems', 'CleanTech', 'Open', 'Vertical-axis urban micro-turbines', ['AeroV3', 'WindTelemetry']),
    ('WorkPulse HQ', 'SaaS & Enterprise', 'Demo Live', 'Async engineering & sprint analytics', ['PulseBoard', 'ShipMetric']),
    ('DeepSight Vision', 'AI & Robotics', 'Open', 'Industrial defect detection at 120fps', ['SightCam', 'DefectNet']),
    ('ClearMint Finance', 'FinTech', 'Open', 'Embedded corporate cards & spend control', ['MintCard', 'SpendAI']),
    ('CloudScale Infra', 'Cloud & Cybersecurity', 'Open', 'Multi-region Kubernetes fleet orchestration', ['ScaleK8s', 'MeshRoute']),
    ('HydroLoop Tech', 'CleanTech', 'Demo Live', 'Closed-loop industrial water purification', ['LoopFilter', 'AquaTrack']),
    ('DocuCraft AI', 'SaaS & Enterprise', 'Open', 'Enterprise contract & compliance copilot', ['CraftReview', 'ClauseBank']),
    ('OmniBotics', 'AI & Robotics', 'Open', 'Autonomous indoor delivery & concierge bots', ['OmniServe', 'NavLIDAR']),
    ('QuantPay', 'FinTech', 'Busy', 'Real-time fraud scoring for payment gateways', ['RiskScore 3', 'ChargebackZero']),
    ('ShieldWall Cloud', 'Cloud & Cybersecurity', 'Open', 'Continuous cloud posture & secret scanning', ['WallScan', 'IAM Guard']),
    ('GreenWatt Analytics', 'CleanTech', 'Open', 'Scope 1-3 carbon accounting for factories', ['WattLedger', 'EcoTwin']),
    ('SyncBridge ERP', 'SaaS & Enterprise', 'Open', 'Composable supply-chain & inventory OS', ['BridgeCore', 'StockCast']),
    ('Vortex Drones', 'AI & Robotics', 'Demo Live', 'Autonomous indoor inspection micro-drones', ['V-Scout', 'DockStation']),
    ('NovaBank API', 'FinTech', 'Open', 'Open-banking & instant KYC verification', ['NovaKYC', 'IBAN Connect']),
    ('PacketStorm Defense', 'Cloud & Cybersecurity', 'Open', 'DDoS mitigation at terabit scale', ['StormShield', 'EdgeWAF']),
    ('CarbonVault', 'CleanTech', 'Open', 'Direct air capture modular units', ['VaultUnit M1', 'CO2 Meter']),
    ('MetricHub', 'SaaS & Enterprise', 'Open', 'Executive BI & natural-language SQL', ['HubQuery', 'BoardDeck']),
    ('Loomis AI', 'AI & Robotics', 'Open', 'Multimodal voice agents for support teams', ['VoiceCore', 'AgentStudio']),
    ('SwiftSettle', 'FinTech', 'Open', 'Instant payroll & contractor payouts', ['SwiftPay', 'TaxSync']),
    ('KubeGuard', 'Cloud & Cybersecurity', 'Demo Live', 'eBPF runtime container security', ['GuardProbe', 'PolicyEngine']),
    ('TerraSense', 'CleanTech', 'Open', 'IoT soil & precision agriculture sensors', ['TerraNode', 'CropForecast']),
    ('Talon Ops', 'SaaS & Enterprise', 'Open', 'Automated incident response & on-call', ['TalonAlert', 'RunbookAI']),
    ('MechMind Labs', 'AI & Robotics', 'Open', 'Sim-to-real reinforcement learning SDK', ['MechSim', 'PolicyHub']),
    ('Fut-Bix Core AI', 'AI & Robotics', 'Demo Live', 'Flagship enterprise foundation models & spatial twin', ['Fut-Bix Studio', 'Spatial Twin OS']),
    ('Aegis Cloud Global', 'Cloud & Cybersecurity', 'Demo Live', 'Sovereign AI cloud & confidential computing', ['Aegis Enclave', 'GPU Fabric']),
    ('Meridian FinTech', 'FinTech', 'Open', 'Next-gen institutional liquidity & settlement', ['Meridian Core', 'InstantFX']),
    ('Helios Clean Energy', 'CleanTech', 'Demo Live', 'Utility-scale clean energy & smart grid twin', ['Helios GridOS', 'Fusion Storage']),
  ];

  static final List<DemoBooth> booths = _generateBooths();

  static List<DemoBooth> _generateBooths() {
    final list = <DemoBooth>[];
    var idx = 0;
    const zones = [
      ('A', [12.0, 16.0, 20.0, 24.0], 6.0, 9.0, 5.5, 12.5),
      ('B', [66.0, 70.0, 74.0, 78.0], 6.0, 9.0, 5.5, 12.5),
      ('C', [12.0, 16.0, 20.0, 24.0], 19.0, 22.0, 18.5, 25.5),
      ('D', [66.0, 70.0, 74.0, 78.0], 19.0, 22.0, 18.5, 25.5),
    ];

    for (final (zone, xs, r1y, r2y, d1y, d2y) in zones) {
      for (var i = 0; i < xs.length; i++) {
        final cx = xs[i];
        final s = _seeds[idx++];
        list.add(DemoBooth(
          id: '$zone-0${i + 1}',
          zone: zone,
          tier: i == 0 ? 'Premium' : 'Standard',
          minX: cx - 1.5,
          minY: r1y,
          maxX: cx + 1.5,
          maxY: r1y + 3,
          heightMeters: 2.8,
          doorX: cx,
          doorY: d1y,
          companyName: s.$1,
          category: s.$2,
          status: s.$3,
          tagline: s.$4,
          products: s.$5,
          color: categoryColors[s.$2]!,
        ));
      }
      for (var i = 0; i < xs.length; i++) {
        final cx = xs[i];
        final s = _seeds[idx++];
        list.add(DemoBooth(
          id: '$zone-0${i + 5}',
          zone: zone,
          tier: i == 3 ? 'Premium' : 'Standard',
          minX: cx - 1.5,
          minY: r2y,
          maxX: cx + 1.5,
          maxY: r2y + 3,
          heightMeters: 2.8,
          doorX: cx,
          doorY: d2y,
          companyName: s.$1,
          category: s.$2,
          status: s.$3,
          tagline: s.$4,
          products: s.$5,
          color: categoryColors[s.$2]!,
        ));
      }
    }

    const anchors = [
      ('S-01', 38.0, 22.0, 44.5, 25.0),
      ('S-02', 56.0, 22.0, 55.5, 25.0),
      ('S-03', 38.0, 37.0, 44.5, 40.0),
      ('S-04', 56.0, 37.0, 55.5, 40.0),
    ];
    for (final (id, minX, minY, dx, dy) in anchors) {
      final s = _seeds[idx++];
      list.add(DemoBooth(
        id: id,
        zone: 'S',
        tier: 'Sponsor',
        minX: minX,
        minY: minY,
        maxX: minX + 6,
        maxY: minY + 6,
        heightMeters: 4.5,
        doorX: dx,
        doorY: dy,
        companyName: s.$1,
        category: s.$2,
        status: s.$3,
        tagline: s.$4,
        products: s.$5,
        color: categoryColors[s.$2]!,
      ));
    }
    return list;
  }

  static Map<String, dynamic> boothsGeoJson() {
    return {
      'type': 'FeatureCollection',
      'features': booths.map((b) {
        final hex = '#${b.color.toARGB32().toRadixString(16).substring(2)}';
        return {
          'type': 'Feature',
          'properties': {
            'id': b.id,
            'companyName': b.companyName,
            'category': b.category,
            'height': b.heightMeters,
            'color': hex,
          },
          'geometry': {
            'type': 'Polygon',
            'coordinates': [
              [
                [b.minX * meterToDeg, b.minY * meterToDeg],
                [b.maxX * meterToDeg, b.minY * meterToDeg],
                [b.maxX * meterToDeg, b.maxY * meterToDeg],
                [b.minX * meterToDeg, b.maxY * meterToDeg],
                [b.minX * meterToDeg, b.minY * meterToDeg],
              ]
            ],
          },
        };
      }).toList(),
    };
  }

  /// Offline A* route between (startX, startY) and target (endX, endY) along walkable aisles.
  static ComputedDemoRoute computeRouteToPoint(
    double startX,
    double startY,
    double endX,
    double endY,
    String targetLabel,
  ) {
    final nodes = <String, NavNode>{};
    final adj = <String, List<(String, double)>>{};

    void addNode(String id, double x, double y) {
      nodes[id] = NavNode(id, x, y);
      adj.putIfAbsent(id, () => []);
    }

    void addEdge(String a, String b) {
      final na = nodes[a]!;
      final nb = nodes[b]!;
      final d = math.sqrt((na.x - nb.x) * (na.x - nb.x) + (na.y - nb.y) * (na.y - nb.y));
      adj[a]!.add((b, d));
      adj[b]!.add((a, d));
    }

    // Central Boulevard spine
    const cbYs = [2.0, 4.0, 15.0, 25.0, 30.0, 40.0, 45.0, 55.0];
    for (final y in cbYs) {
      addNode('cb_${y.toInt()}', 50, y);
    }
    for (var i = 0; i < cbYs.length - 1; i++) {
      addEdge('cb_${cbYs[i].toInt()}', 'cb_${cbYs[i + 1].toInt()}');
    }

    void wireRow(String prefix, double y, List<double> xs) {
      final ids = <String>[];
      for (final x in xs) {
        final id = x == 50 ? 'cb_${y.toInt()}' : '${prefix}_${x.toInt()}';
        if (!nodes.containsKey(id)) addNode(id, x, y);
        ids.add(id);
      }
      for (var i = 0; i < ids.length - 1; i++) {
        addEdge(ids[i], ids[i + 1]);
      }
    }

    wireRow('prom', 4, [12, 16, 20, 24, 50, 66, 70, 74, 78, 90]);
    wireRow('a1', 15, [12, 16, 20, 24, 35, 50, 65, 66, 70, 74, 78]);
    wireRow('a2', 30, [12, 16, 20, 24, 35, 50, 65, 66, 70, 74, 78]);
    wireRow('a3', 45, [10, 35, 50, 65, 90]);

    addEdge('a1_35', 'a2_35');
    addEdge('a2_35', 'a3_35');
    addEdge('a1_65', 'a2_65');
    addEdge('a2_65', 'a3_65');

    // Connect start and goal to their nearest graph nodes
    String nearestNode(double x, double y) {
      var best = 'cb_2';
      var bestD = double.infinity;
      for (final n in nodes.values) {
        final d = math.sqrt((n.x - x) * (n.x - x) + (n.y - y) * (n.y - y));
        if (d < bestD) {
          bestD = d;
          best = n.id;
        }
      }
      return best;
    }

    final startId = nearestNode(startX, startY);
    final goalId = nearestNode(endX, endY);

    // A* search
    final open = <String>{startId};
    final cameFrom = <String, String>{};
    final gScore = <String, double>{startId: 0.0};
    final fScore = <String, double>{
      startId: math.sqrt((nodes[startId]!.x - nodes[goalId]!.x) * (nodes[startId]!.x - nodes[goalId]!.x) +
          (nodes[startId]!.y - nodes[goalId]!.y) * (nodes[startId]!.y - nodes[goalId]!.y)),
    };

    while (open.isNotEmpty) {
      var current = open.first;
      var lowF = fScore[current] ?? double.infinity;
      for (final id in open) {
        final f = fScore[id] ?? double.infinity;
        if (f < lowF) {
          lowF = f;
          current = id;
        }
      }

      if (current == goalId) {
        final path = <Offset>[Offset(endX, endY)];
        var cur = current;
        while (cameFrom.containsKey(cur)) {
          path.add(Offset(nodes[cur]!.x, nodes[cur]!.y));
          cur = cameFrom[cur]!;
        }
        path.add(Offset(nodes[startId]!.x, nodes[startId]!.y));
        path.add(Offset(startX, startY));
        final ordered = path.reversed.toList();

        var total = 0.0;
        for (var i = 0; i < ordered.length - 1; i++) {
          final dx = ordered[i + 1].dx - ordered[i].dx;
          final dy = ordered[i + 1].dy - ordered[i].dy;
          total += math.sqrt(dx * dx + dy * dy);
        }
        return ComputedDemoRoute(
          points: ordered,
          totalMeters: double.parse(total.toStringAsFixed(1)),
          walkSeconds: math.max(5, (total / 1.3).round()),
          steps: [
            'Start at your current position (${startX.toInt()}m, ${startY.toInt()}m)',
            'Follow glowing aisle path (${total.round()}m)',
            'Arrive at $targetLabel',
          ],
        );
      }

      open.remove(current);
      for (final (neighbor, weight) in adj[current] ?? const <(String, double)>[]) {
        final tentG = (gScore[current] ?? double.infinity) + weight;
        if (tentG < (gScore[neighbor] ?? double.infinity)) {
          cameFrom[neighbor] = current;
          gScore[neighbor] = tentG;
          final hn = nodes[neighbor]!;
          final hg = nodes[goalId]!;
          fScore[neighbor] = tentG + math.sqrt((hn.x - hg.x) * (hn.x - hg.x) + (hn.y - hg.y) * (hn.y - hg.y));
          open.add(neighbor);
        }
      }
    }

    return ComputedDemoRoute(
      points: [Offset(startX, startY), Offset(endX, endY)],
      totalMeters: 0,
      walkSeconds: 5,
      steps: ['Head directly to $targetLabel'],
    );
  }
}
