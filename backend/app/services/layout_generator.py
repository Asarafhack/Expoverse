import math
import re
from app.schemas.expo import (
    BoothCategory,
    BoothSchema,
    BoothStatus,
    BoothTier,
    ExpoEventSchema,
    FacilitySchema,
    MeterBounds,
    NavEdgeTarget,
    NavGraphSchema,
    NavNodeSchema,
)

METER_TO_DEG = 0.000009

CATEGORY_COLORS: dict[BoothCategory, str] = {
    "AI & Robotics": "#06b6d4",
    "FinTech": "#10b981",
    "Cloud & Cybersecurity": "#6366f1",
    "CleanTech": "#84cc16",
    "SaaS & Enterprise": "#f59e0b",
}


def meters_to_lng_lat(x: float, y: float) -> list[float]:
    return [x * METER_TO_DEG, y * METER_TO_DEG]


def bounds_to_polygon_ring(b: MeterBounds) -> list[list[float]]:
    return [
        meters_to_lng_lat(b.minX, b.minY),
        meters_to_lng_lat(b.maxX, b.minY),
        meters_to_lng_lat(b.maxX, b.maxY),
        meters_to_lng_lat(b.minX, b.maxY),
        meters_to_lng_lat(b.minX, b.minY),
    ]


DEMO_EXHIBITORS: list[tuple[str, BoothCategory, BoothStatus, str, list[str]]] = [
    ("NeuroGrid Robotics", "AI & Robotics", "Demo Live", "Autonomous warehouse picking & cobot vision", ["GridArm X4", "VisionOS SDK"]),
    ("SynapseEdge AI", "AI & Robotics", "Open", "Sub-10ms edge inference accelerators", ["EdgeCore NPU", "TensorMesh"]),
    ("PayPulse Global", "FinTech", "Open", "Instant cross-border B2B settlement rails", ["PulsePay API", "FX Guard"]),
    ("VaultZero Security", "Cloud & Cybersecurity", "Demo Live", "Zero-trust identity for hybrid cloud", ["VZ Mesh", "KeyShield"]),
    ("Solaris Microgrid", "CleanTech", "Open", "AI-balanced commercial battery storage", ["SunCell 200", "GridMind"]),
    ("FlowStack CRM", "SaaS & Enterprise", "Open", "Unified revenue ops & deal intelligence", ["FlowCRM", "DealPulse"]),
    ("Kinetix Cobots", "AI & Robotics", "Busy", "Precision force-feedback assembly arms", ["K-Arm 600", "SafeSense"]),
    ("LedgerFlow", "FinTech", "Open", "Automated treasury & real-time audit", ["TreasuryOS", "AuditSync"]),
    ("CipherNet Labs", "Cloud & Cybersecurity", "Open", "Post-quantum TLS & API threat defense", ["PQ-Gate", "API Sentinel"]),
    ("AeroWind Systems", "CleanTech", "Open", "Vertical-axis urban micro-turbines", ["AeroV3", "WindTelemetry"]),
    ("WorkPulse HQ", "SaaS & Enterprise", "Demo Live", "Async engineering & sprint analytics", ["PulseBoard", "ShipMetric"]),
    ("DeepSight Vision", "AI & Robotics", "Open", "Industrial defect detection at 120fps", ["SightCam", "DefectNet"]),
    ("ClearMint Finance", "FinTech", "Open", "Embedded corporate cards & spend control", ["MintCard", "SpendAI"]),
    ("CloudScale Infra", "Cloud & Cybersecurity", "Open", "Multi-region Kubernetes fleet orchestration", ["ScaleK8s", "MeshRoute"]),
    ("HydroLoop Tech", "CleanTech", "Demo Live", "Closed-loop industrial water purification", ["LoopFilter", "AquaTrack"]),
    ("DocuCraft AI", "SaaS & Enterprise", "Open", "Enterprise contract & compliance copilot", ["CraftReview", "ClauseBank"]),
    ("OmniBotics", "AI & Robotics", "Open", "Autonomous indoor delivery & concierge bots", ["OmniServe", "NavLIDAR"]),
    ("QuantPay", "FinTech", "Busy", "Real-time fraud scoring for payment gateways", ["RiskScore 3", "ChargebackZero"]),
    ("ShieldWall Cloud", "Cloud & Cybersecurity", "Open", "Continuous cloud posture & secret scanning", ["WallScan", "IAM Guard"]),
    ("GreenWatt Analytics", "CleanTech", "Open", "Scope 1-3 carbon accounting for factories", ["WattLedger", "EcoTwin"]),
    ("SyncBridge ERP", "SaaS & Enterprise", "Open", "Composable supply-chain & inventory OS", ["BridgeCore", "StockCast"]),
    ("Vortex Drones", "AI & Robotics", "Demo Live", "Autonomous indoor inspection micro-drones", ["V-Scout", "DockStation"]),
    ("NovaBank API", "FinTech", "Open", "Open-banking & instant KYC verification", ["NovaKYC", "IBAN Connect"]),
    ("PacketStorm Defense", "Cloud & Cybersecurity", "Open", "DDoS mitigation at terabit scale", ["StormShield", "EdgeWAF"]),
    ("CarbonVault", "CleanTech", "Open", "Direct air capture modular units", ["VaultUnit M1", "CO2 Meter"]),
    ("MetricHub", "SaaS & Enterprise", "Open", "Executive BI & natural-language SQL", ["HubQuery", "BoardDeck"]),
    ("Loomis AI", "AI & Robotics", "Open", "Multimodal voice agents for support teams", ["VoiceCore", "AgentStudio"]),
    ("SwiftSettle", "FinTech", "Open", "Instant payroll & contractor payouts", ["SwiftPay", "TaxSync"]),
    ("KubeGuard", "Cloud & Cybersecurity", "Demo Live", "eBPF runtime container security", ["GuardProbe", "PolicyEngine"]),
    ("TerraSense", "CleanTech", "Open", "IoT soil & precision agriculture sensors", ["TerraNode", "CropForecast"]),
    ("Talon Ops", "SaaS & Enterprise", "Open", "Automated incident response & on-call", ["TalonAlert", "RunbookAI"]),
    ("MechMind Labs", "AI & Robotics", "Open", "Sim-to-real reinforcement learning SDK", ["MechSim", "PolicyHub"]),
    ("Fut-Bix Core AI", "AI & Robotics", "Demo Live", "Flagship enterprise foundation models & spatial twin", ["Fut-Bix Studio", "Spatial Twin OS"]),
    ("Aegis Cloud Global", "Cloud & Cybersecurity", "Demo Live", "Sovereign AI cloud & confidential computing", ["Aegis Enclave", "GPU Fabric"]),
    ("Meridian FinTech", "FinTech", "Open", "Next-gen institutional liquidity & settlement", ["Meridian Core", "InstantFX"]),
    ("Helios Clean Energy", "CleanTech", "Demo Live", "Utility-scale clean energy & smart grid twin", ["Helios GridOS", "Fusion Storage"]),
]


def _make_booth(
    booth_id: str,
    zone: str,
    tier: BoothTier,
    min_x: float,
    min_y: float,
    max_x: float,
    max_y: float,
    height_m: float,
    door_x: float,
    door_y: float,
    seed: tuple[str, BoothCategory, BoothStatus, str, list[str]],
    idx: int,
) -> BoothSchema:
    company, category, status, tagline, products = seed
    slug = re.sub(r"[^a-z0-9]+", "", company.lower())
    return BoothSchema(
        id=booth_id,
        zone=zone,  # type: ignore[arg-type]
        tier=tier,
        bounds=MeterBounds(minX=min_x, minY=min_y, maxX=max_x, maxY=max_y),
        heightMeters=height_m,
        doorX=door_x,
        doorY=door_y,
        companyName=company,
        category=category,
        status=status,
        tagline=tagline,
        description=f"{company} showcases {tagline.lower()} at Fut-Bix Tech & Innovation Expo 2026. Visit Booth {booth_id} for live walkthroughs.",
        products=products,
        contactEmail=f"hello@{slug}.io",
        website=f"https://{slug}.io",
        accentColor=CATEGORY_COLORS[category],
        visitorCount=140 + ((idx * 37) % 380),
    )


def _add_edge(graph: NavGraphSchema, a_id: str, b_id: str) -> None:
    a = graph.nodes[a_id]
    b = graph.nodes[b_id]
    w = math.hypot(a.x - b.x, a.y - b.y)
    if all(e.to != b_id for e in graph.adjacency[a_id]):
        graph.adjacency[a_id].append(NavEdgeTarget(to=b_id, weight=w))
    if all(e.to != a_id for e in graph.adjacency[b_id]):
        graph.adjacency[b_id].append(NavEdgeTarget(to=a_id, weight=w))


def _add_node(graph: NavGraphSchema, node: NavNodeSchema) -> None:
    graph.nodes[node.id] = node
    graph.adjacency.setdefault(node.id, [])


def generate_futbix_event() -> ExpoEventSchema:
    booths: list[BoothSchema] = []
    idx = 0

    zones = [
        ("A", [12, 16, 20, 24], 6, 9, 5.5, 12.5),
        ("B", [66, 70, 74, 78], 6, 9, 5.5, 12.5),
        ("C", [12, 16, 20, 24], 19, 22, 18.5, 25.5),
        ("D", [66, 70, 74, 78], 19, 22, 18.5, 25.5),
    ]

    for zone, xs, r1_y, r2_y, d1_y, d2_y in zones:
        for i, cx in enumerate(xs):
            booths.append(
                _make_booth(
                    f"{zone}-0{i+1}",
                    zone,
                    "Premium" if i == 0 else "Standard",
                    cx - 1.5,
                    r1_y,
                    cx + 1.5,
                    r1_y + 3,
                    2.5,
                    cx,
                    d1_y,
                    DEMO_EXHIBITORS[idx],
                    idx + 1,
                )
            )
            idx += 1
        for i, cx in enumerate(xs):
            booths.append(
                _make_booth(
                    f"{zone}-0{i+5}",
                    zone,
                    "Premium" if i == 3 else "Standard",
                    cx - 1.5,
                    r2_y,
                    cx + 1.5,
                    r2_y + 3,
                    2.5,
                    cx,
                    d2_y,
                    DEMO_EXHIBITORS[idx],
                    idx + 1,
                )
            )
            idx += 1

    anchors = [
        ("S-01", 38, 22, 44.5, 25),
        ("S-02", 56, 22, 55.5, 25),
        ("S-03", 38, 37, 44.5, 40),
        ("S-04", 56, 37, 55.5, 40),
    ]
    for bid, min_x, min_y, door_x, door_y in anchors:
        booths.append(
            _make_booth(
                bid,
                "S",
                "Sponsor",
                min_x,
                min_y,
                min_x + 6,
                min_y + 6,
                4.2,
                door_x,
                door_y,
                DEMO_EXHIBITORS[idx],
                idx + 1,
            )
        )
        idx += 1

    facilities = [
        FacilitySchema(id="fac-entrance", name="Main Entrance & Registration", type="entrance", x=50, y=2, description="Badge pickup, check-in kiosks, and starting point."),
        FacilitySchema(id="fac-stage", name="Main Keynote Stage", type="stage", x=50, y=55, description="Keynotes, live AI demos, and founder panels."),
        FacilitySchema(id="fac-food", name="Food Court & Café", type="food", x=10, y=54, description="Specialty coffee, lunch bowls, and networking lounge."),
        FacilitySchema(id="fac-restrooms", name="Restrooms", type="restroom", x=90, y=54, description="Accessible restrooms & hydration station."),
        FacilitySchema(id="fac-medical", name="Help Desk & Medical", type="medical", x=90, y=6, description="Visitor support, lost & found, and first aid."),
    ]

    graph = NavGraphSchema(nodes={}, adjacency={})

    cb_ys = [2, 4, 15, 25, 30, 40, 45, 55]
    for y in cb_ys:
        _add_node(graph, NavNodeSchema(id=f"cb_{y}", x=50, y=y, isIntersection=True))
    for i in range(len(cb_ys) - 1):
        _add_edge(graph, f"cb_{cb_ys[i]}", f"cb_{cb_ys[i+1]}")

    def wire_horizontal(prefix: str, y: float, xs: list[int]) -> None:
        ids = []
        for x in xs:
            nid = f"cb_{int(y)}" if x == 50 else f"{prefix}_{x}"
            if nid not in graph.nodes:
                _add_node(graph, NavNodeSchema(id=nid, x=x, y=y, isIntersection=True))
            ids.append(nid)
        for i in range(len(ids) - 1):
            _add_edge(graph, ids[i], ids[i + 1])

    wire_horizontal("prom", 4, [12, 16, 20, 24, 50, 66, 70, 74, 78, 90])
    wire_horizontal("a1", 15, [12, 16, 20, 24, 35, 50, 65, 66, 70, 74, 78])
    wire_horizontal("a2", 30, [12, 16, 20, 24, 35, 50, 65, 66, 70, 74, 78])
    wire_horizontal("a3", 45, [10, 35, 50, 65, 90])

    _add_edge(graph, "a1_35", "a2_35")
    _add_edge(graph, "a2_35", "a3_35")
    _add_edge(graph, "a1_65", "a2_65")
    _add_edge(graph, "a2_65", "a3_65")

    _add_node(graph, NavNodeSchema(id="fac_fac-entrance", x=50, y=2, label="Main Entrance"))
    _add_edge(graph, "fac_fac-entrance", "cb_2")

    _add_node(graph, NavNodeSchema(id="fac_fac-stage", x=50, y=55, label="Main Keynote Stage"))
    _add_edge(graph, "fac_fac-stage", "cb_55")

    _add_node(graph, NavNodeSchema(id="fac_fac-food", x=10, y=54, label="Food Court & Café"))
    _add_edge(graph, "fac_fac-food", "a3_10")

    _add_node(graph, NavNodeSchema(id="fac_fac-restrooms", x=90, y=54, label="Restrooms"))
    _add_edge(graph, "fac_fac-restrooms", "a3_90")

    _add_node(graph, NavNodeSchema(id="fac_fac-medical", x=90, y=6, label="Help Desk & Medical"))
    _add_edge(graph, "fac_fac-medical", "prom_90")

    for b in booths:
        door_id = f"door_{b.id}"
        _add_node(graph, NavNodeSchema(id=door_id, x=b.doorX, y=b.doorY, boothId=b.id, label=f"Booth {b.id}"))
        if b.zone == "S":
            cb_y = 25 if b.doorY < 30 else 40
            _add_edge(graph, door_id, f"cb_{cb_y}")
        elif b.doorY == 5.5:
            _add_edge(graph, door_id, f"prom_{int(b.doorX)}")
        elif b.doorY in (12.5, 18.5):
            _add_edge(graph, door_id, f"a1_{int(b.doorX)}")
        elif b.doorY == 25.5:
            _add_edge(graph, door_id, f"a2_{int(b.doorX)}")

    return ExpoEventSchema(
        id="futbix-2026",
        name="Fut-Bix Tech & Innovation Expo 2026",
        subtitle="Hall A · Intelligent Digital Twin",
        venue="Fut-Bix Convention Center",
        dates="Nov 12 – 14, 2026",
        hallWidthMeters=100,
        hallDepthMeters=60,
        entrance={"x": 50, "y": 2},
        booths=booths,
        facilities=facilities,
        graph=graph,
    )


def booths_geojson(event: ExpoEventSchema) -> dict:
    return {
        "type": "FeatureCollection",
        "features": [
            {
                "type": "Feature",
                "properties": {
                    "id": b.id,
                    "companyName": b.companyName,
                    "category": b.category,
                    "tier": b.tier,
                    "status": b.status,
                    "height": b.heightMeters,
                    "baseHeight": 0,
                    "color": b.accentColor,
                },
                "geometry": {
                    "type": "Polygon",
                    "coordinates": [bounds_to_polygon_ring(b.bounds)],
                },
            }
            for b in event.booths
        ],
    }
