import type {
  Booth,
  BoothCategory,
  BoothStatus,
  BoothTier,
  ExpoEvent,
  Facility,
  NavGraph,
  NavNode,
} from '../types/expo';

const CATEGORY_COLORS: Record<BoothCategory, string> = {
  'AI & Robotics': '#06b6d4',
  'FinTech': '#10b981',
  'Cloud & Cybersecurity': '#6366f1',
  'CleanTech': '#84cc16',
  'SaaS & Enterprise': '#f59e0b',
};

interface ExhibitorSeed {
  companyName: string;
  category: BoothCategory;
  status: BoothStatus;
  tagline: string;
  products: string[];
}

const DEMO_EXHIBITORS: ExhibitorSeed[] = [
  // Zone A (A-01 .. A-08)
  { companyName: 'NeuroGrid Robotics', category: 'AI & Robotics', status: 'Demo Live', tagline: 'Autonomous warehouse picking & cobot vision', products: ['GridArm X4', 'VisionOS SDK'] },
  { companyName: 'SynapseEdge AI', category: 'AI & Robotics', status: 'Open', tagline: 'Sub-10ms edge inference accelerators', products: ['EdgeCore NPU', 'TensorMesh'] },
  { companyName: 'PayPulse Global', category: 'FinTech', status: 'Open', tagline: 'Instant cross-border B2B settlement rails', products: ['PulsePay API', 'FX Guard'] },
  { companyName: 'VaultZero Security', category: 'Cloud & Cybersecurity', status: 'Demo Live', tagline: 'Zero-trust identity for hybrid cloud', products: ['VZ Mesh', 'KeyShield'] },
  { companyName: 'Solaris Microgrid', category: 'CleanTech', status: 'Open', tagline: 'AI-balanced commercial battery storage', products: ['SunCell 200', 'GridMind'] },
  { companyName: 'FlowStack CRM', category: 'SaaS & Enterprise', status: 'Open', tagline: 'Unified revenue ops & deal intelligence', products: ['FlowCRM', 'DealPulse'] },
  { companyName: 'Kinetix Cobots', category: 'AI & Robotics', status: 'Busy', tagline: 'Precision force-feedback assembly arms', products: ['K-Arm 600', 'SafeSense'] },
  { companyName: 'LedgerFlow', category: 'FinTech', status: 'Open', tagline: 'Automated treasury & real-time audit', products: ['TreasuryOS', 'AuditSync'] },

  // Zone B (B-01 .. B-08)
  { companyName: 'CipherNet Labs', category: 'Cloud & Cybersecurity', status: 'Open', tagline: 'Post-quantum TLS & API threat defense', products: ['PQ-Gate', 'API Sentinel'] },
  { companyName: 'AeroWind Systems', category: 'CleanTech', status: 'Open', tagline: 'Vertical-axis urban micro-turbines', products: ['AeroV3', 'WindTelemetry'] },
  { companyName: 'WorkPulse HQ', category: 'SaaS & Enterprise', status: 'Demo Live', tagline: 'Async engineering & sprint analytics', products: ['PulseBoard', 'ShipMetric'] },
  { companyName: 'DeepSight Vision', category: 'AI & Robotics', status: 'Open', tagline: 'Industrial defect detection at 120fps', products: ['SightCam', 'DefectNet'] },
  { companyName: 'ClearMint Finance', category: 'FinTech', status: 'Open', tagline: 'Embedded corporate cards & spend control', products: ['MintCard', 'SpendAI'] },
  { companyName: 'CloudScale Infra', category: 'Cloud & Cybersecurity', status: 'Open', tagline: 'Multi-region Kubernetes fleet orchestration', products: ['ScaleK8s', 'MeshRoute'] },
  { companyName: 'HydroLoop Tech', category: 'CleanTech', status: 'Demo Live', tagline: 'Closed-loop industrial water purification', products: ['LoopFilter', 'AquaTrack'] },
  { companyName: 'DocuCraft AI', category: 'SaaS & Enterprise', status: 'Open', tagline: 'Enterprise contract & compliance copilot', products: ['CraftReview', 'ClauseBank'] },

  // Zone C (C-01 .. C-08)
  { companyName: 'OmniBotics', category: 'AI & Robotics', status: 'Open', tagline: 'Autonomous indoor delivery & concierge bots', products: ['OmniServe', 'NavLIDAR'] },
  { companyName: 'QuantPay', category: 'FinTech', status: 'Busy', tagline: 'Real-time fraud scoring for payment gateways', products: ['RiskScore 3', 'ChargebackZero'] },
  { companyName: 'ShieldWall Cloud', category: 'Cloud & Cybersecurity', status: 'Open', tagline: 'Continuous cloud posture & secret scanning', products: ['WallScan', 'IAM Guard'] },
  { companyName: 'GreenWatt Analytics', category: 'CleanTech', status: 'Open', tagline: 'Scope 1-3 carbon accounting for factories', products: ['WattLedger', 'EcoTwin'] },
  { companyName: 'SyncBridge ERP', category: 'SaaS & Enterprise', status: 'Open', tagline: 'Composable supply-chain & inventory OS', products: ['BridgeCore', 'StockCast'] },
  { companyName: 'Vortex Drones', category: 'AI & Robotics', status: 'Demo Live', tagline: 'Autonomous indoor inspection micro-drones', products: ['V-Scout', 'DockStation'] },
  { companyName: 'NovaBank API', category: 'FinTech', status: 'Open', tagline: 'Open-banking & instant KYC verification', products: ['NovaKYC', 'IBAN Connect'] },
  { companyName: 'PacketStorm Defense', category: 'Cloud & Cybersecurity', status: 'Open', tagline: 'DDoS mitigation at terabit scale', products: ['StormShield', 'EdgeWAF'] },

  // Zone D (D-01 .. D-08)
  { companyName: 'CarbonVault', category: 'CleanTech', status: 'Open', tagline: 'Direct air capture modular units', products: ['VaultUnit M1', 'CO2 Meter'] },
  { companyName: 'MetricHub', category: 'SaaS & Enterprise', status: 'Open', tagline: 'Executive BI & natural-language SQL', products: ['HubQuery', 'BoardDeck'] },
  { companyName: 'Loomis AI', category: 'AI & Robotics', status: 'Open', tagline: 'Multimodal voice agents for support teams', products: ['VoiceCore', 'AgentStudio'] },
  { companyName: 'SwiftSettle', category: 'FinTech', status: 'Open', tagline: 'Instant payroll & contractor payouts', products: ['SwiftPay', 'TaxSync'] },
  { companyName: 'KubeGuard', category: 'Cloud & Cybersecurity', status: 'Demo Live', tagline: 'eBPF runtime container security', products: ['GuardProbe', 'PolicyEngine'] },
  { companyName: 'TerraSense', category: 'CleanTech', status: 'Open', tagline: 'IoT soil & precision agriculture sensors', products: ['TerraNode', 'CropForecast'] },
  { companyName: 'Talon Ops', category: 'SaaS & Enterprise', status: 'Open', tagline: 'Automated incident response & on-call', products: ['TalonAlert', 'RunbookAI'] },
  { companyName: 'MechMind Labs', category: 'AI & Robotics', status: 'Open', tagline: 'Sim-to-real reinforcement learning SDK', products: ['MechSim', 'PolicyHub'] },

  // Anchor / Sponsor Islands (S-01 .. S-04)
  { companyName: 'Fut-Bix Core AI', category: 'AI & Robotics', status: 'Demo Live', tagline: 'Flagship enterprise foundation models & spatial twin', products: ['Fut-Bix Studio', 'Spatial Twin OS'] },
  { companyName: 'Aegis Cloud Global', category: 'Cloud & Cybersecurity', status: 'Demo Live', tagline: 'Sovereign AI cloud & confidential computing', products: ['Aegis Enclave', 'GPU Fabric'] },
  { companyName: 'Meridian FinTech', category: 'FinTech', status: 'Open', tagline: 'Next-gen institutional liquidity & settlement', products: ['Meridian Core', 'InstantFX'] },
  { companyName: 'Helios Clean Energy', category: 'CleanTech', status: 'Demo Live', tagline: 'Utility-scale clean energy & smart grid twin', products: ['Helios GridOS', 'Fusion Storage'] },
];

function makeBooth(
  id: string,
  zone: Booth['zone'],
  tier: BoothTier,
  minX: number,
  minY: number,
  maxX: number,
  maxY: number,
  heightMeters: number,
  doorX: number,
  doorY: number,
  seed: ExhibitorSeed,
  idx: number
): Booth {
  const slug = seed.companyName.toLowerCase().replace(/[^a-z0-9]+/g, '');
  return {
    id,
    zone,
    tier,
    bounds: { minX, minY, maxX, maxY },
    heightMeters,
    doorX,
    doorY,
    companyName: seed.companyName,
    category: seed.category,
    status: seed.status,
    tagline: seed.tagline,
    description: `${seed.companyName} showcases ${seed.tagline.toLowerCase()} at Fut-Bix Tech & Innovation Expo 2026. Visit Booth ${id} for live product walkthroughs and partner briefings.`,
    products: seed.products,
    contactEmail: `hello@${slug}.io`,
    website: `https://${slug}.io`,
    accentColor: CATEGORY_COLORS[seed.category],
    visitorCount: 140 + ((idx * 37) % 380),
  };
}

function addNode(graph: NavGraph, node: NavNode) {
  graph.nodes[node.id] = node;
  if (!graph.adjacency[node.id]) graph.adjacency[node.id] = [];
}

function addEdge(graph: NavGraph, aId: string, bId: string) {
  const a = graph.nodes[aId];
  const b = graph.nodes[bId];
  if (!a || !b) return;
  const w = Math.hypot(a.x - b.x, a.y - b.y);
  if (!graph.adjacency[aId].some((e) => e.to === bId)) {
    graph.adjacency[aId].push({ to: bId, weight: w });
  }
  if (!graph.adjacency[bId].some((e) => e.to === aId)) {
    graph.adjacency[bId].push({ to: aId, weight: w });
  }
}

function connectChain(graph: NavGraph, ids: string[]) {
  for (let i = 0; i < ids.length - 1; i++) {
    addEdge(graph, ids[i], ids[i + 1]);
  }
}

export function generateFutBixEvent(): ExpoEvent {
  const booths: Booth[] = [];
  let seedIdx = 0;

  const zoneConfigs: Array<{
    zone: 'A' | 'B' | 'C' | 'D';
    xs: number[];
    row1Y: number;
    row2Y: number;
    door1Y: number;
    door2Y: number;
  }> = [
    { zone: 'A', xs: [12, 16, 20, 24], row1Y: 6, row2Y: 9, door1Y: 5.5, door2Y: 12.5 },
    { zone: 'B', xs: [66, 70, 74, 78], row1Y: 6, row2Y: 9, door1Y: 5.5, door2Y: 12.5 },
    { zone: 'C', xs: [12, 16, 20, 24], row1Y: 19, row2Y: 22, door1Y: 18.5, door2Y: 25.5 },
    { zone: 'D', xs: [66, 70, 74, 78], row1Y: 19, row2Y: 22, door1Y: 18.5, door2Y: 25.5 },
  ];

  for (const cfg of zoneConfigs) {
    cfg.xs.forEach((cx, i) => {
      const id1 = `${cfg.zone}-0${i + 1}`;
      booths.push(
        makeBooth(
          id1,
          cfg.zone,
          i === 0 ? 'Premium' : 'Standard',
          cx - 1.5,
          cfg.row1Y,
          cx + 1.5,
          cfg.row1Y + 3,
          2.8,
          cx,
          cfg.door1Y,
          DEMO_EXHIBITORS[seedIdx++],
          seedIdx
        )
      );
    });
    cfg.xs.forEach((cx, i) => {
      const id2 = `${cfg.zone}-0${i + 5}`;
      booths.push(
        makeBooth(
          id2,
          cfg.zone,
          i === 3 ? 'Premium' : 'Standard',
          cx - 1.5,
          cfg.row2Y,
          cx + 1.5,
          cfg.row2Y + 3,
          2.8,
          cx,
          cfg.door2Y,
          DEMO_EXHIBITORS[seedIdx++],
          seedIdx
        )
      );
    });
  }

  // 4 Anchor / Sponsor Island Booths (6m x 6m, height 4.2m)
  const anchors: Array<{ id: string; minX: number; minY: number; doorX: number; doorY: number }> = [
    { id: 'S-01', minX: 38, minY: 22, doorX: 44.5, doorY: 25 },
    { id: 'S-02', minX: 56, minY: 22, doorX: 55.5, doorY: 25 },
    { id: 'S-03', minX: 38, minY: 37, doorX: 44.5, doorY: 40 },
    { id: 'S-04', minX: 56, minY: 37, doorX: 55.5, doorY: 40 },
  ];

  for (const anc of anchors) {
    booths.push(
      makeBooth(
        anc.id,
        'S',
        'Sponsor',
        anc.minX,
        anc.minY,
        anc.minX + 6,
        anc.minY + 6,
        4.5,
        anc.doorX,
        anc.doorY,
        DEMO_EXHIBITORS[seedIdx++],
        seedIdx
      )
    );
  }

  const facilities: Facility[] = [
    {
      id: 'fac-entrance',
      name: 'Main Entrance & Registration',
      type: 'entrance',
      x: 50,
      y: 2,
      description: 'Badge pickup, check-in kiosks, and starting point.',
    },
    {
      id: 'fac-stage',
      name: 'Main Keynote Stage',
      type: 'stage',
      x: 50,
      y: 55,
      description: 'Keynotes, live AI demos, and founder panels.',
    },
    {
      id: 'fac-food',
      name: 'Food Court & Café',
      type: 'food',
      x: 10,
      y: 54,
      description: 'Specialty coffee, lunch bowls, and networking lounge.',
    },
    {
      id: 'fac-restrooms',
      name: 'Restrooms',
      type: 'restroom',
      x: 90,
      y: 54,
      description: 'Accessible restrooms & hydration station.',
    },
    {
      id: 'fac-medical',
      name: 'Help Desk & Medical',
      type: 'medical',
      x: 90,
      y: 6,
      description: 'Visitor support, lost & found, and first aid.',
    },
  ];

  // Build exact walkable navigation graph
  const graph: NavGraph = { nodes: {}, adjacency: {} };

  // Central Boulevard spine (x = 50)
  const cbYs = [2, 4, 15, 25, 30, 40, 45, 55];
  for (const y of cbYs) {
    addNode(graph, { id: `cb_${y}`, x: 50, y, isIntersection: true });
  }
  connectChain(graph, cbYs.map((y) => `cb_${y}`));

  // Registration Promenade (y = 4)
  const promXs = [12, 16, 20, 24, 50, 66, 70, 74, 78, 90];
  for (const x of promXs) {
    const id = x === 50 ? 'cb_4' : `prom_${x}`;
    if (!graph.nodes[id]) addNode(graph, { id, x, y: 4, isIntersection: true });
  }
  connectChain(
    graph,
    promXs.map((x) => (x === 50 ? 'cb_4' : `prom_${x}`))
  );

  // Aisle 1 (y = 15)
  const a1Xs = [12, 16, 20, 24, 35, 50, 65, 66, 70, 74, 78];
  for (const x of a1Xs) {
    const id = x === 50 ? 'cb_15' : `a1_${x}`;
    if (!graph.nodes[id]) addNode(graph, { id, x, y: 15, isIntersection: true });
  }
  connectChain(
    graph,
    a1Xs.map((x) => (x === 50 ? 'cb_15' : `a1_${x}`))
  );

  // Aisle 2 (y = 30)
  const a2Xs = [12, 16, 20, 24, 35, 50, 65, 66, 70, 74, 78];
  for (const x of a2Xs) {
    const id = x === 50 ? 'cb_30' : `a2_${x}`;
    if (!graph.nodes[id]) addNode(graph, { id, x, y: 30, isIntersection: true });
  }
  connectChain(
    graph,
    a2Xs.map((x) => (x === 50 ? 'cb_30' : `a2_${x}`))
  );

  // Aisle 3 (y = 45)
  const a3Xs = [10, 35, 50, 65, 90];
  for (const x of a3Xs) {
    const id = x === 50 ? 'cb_45' : `a3_${x}`;
    if (!graph.nodes[id]) addNode(graph, { id, x, y: 45, isIntersection: true });
  }
  connectChain(
    graph,
    a3Xs.map((x) => (x === 50 ? 'cb_45' : `a3_${x}`))
  );

  // Side vertical aisles (x = 35 and x = 65)
  addEdge(graph, 'a1_35', 'a2_35');
  addEdge(graph, 'a2_35', 'a3_35');
  addEdge(graph, 'a1_65', 'a2_65');
  addEdge(graph, 'a2_65', 'a3_65');

  // Facility nodes & connections
  addNode(graph, { id: 'fac_fac-entrance', x: 50, y: 2, label: 'Main Entrance' });
  addEdge(graph, 'fac_fac-entrance', 'cb_2');

  addNode(graph, { id: 'fac_fac-stage', x: 50, y: 55, label: 'Main Keynote Stage' });
  addEdge(graph, 'fac_fac-stage', 'cb_55');

  addNode(graph, { id: 'fac_fac-food', x: 10, y: 54, label: 'Food Court & Café' });
  addEdge(graph, 'fac_fac-food', 'a3_10');

  addNode(graph, { id: 'fac_fac-restrooms', x: 90, y: 54, label: 'Restrooms' });
  addEdge(graph, 'fac_fac-restrooms', 'a3_90');

  addNode(graph, { id: 'fac_fac-medical', x: 90, y: 6, label: 'Help Desk & Medical' });
  addEdge(graph, 'fac_fac-medical', 'prom_90');

  // Connect every booth door to its nearest aisle spine node
  for (const b of booths) {
    const doorId = `door_${b.id}`;
    addNode(graph, {
      id: doorId,
      x: b.doorX,
      y: b.doorY,
      boothId: b.id,
      label: `Booth ${b.id}`,
    });

    if (b.zone === 'S') {
      const cbY = b.doorY < 30 ? 25 : 40;
      addEdge(graph, doorId, `cb_${cbY}`);
    } else if (b.doorY === 5.5) {
      addEdge(graph, doorId, `prom_${b.doorX}`);
    } else if (b.doorY === 12.5 || b.doorY === 18.5) {
      addEdge(graph, doorId, `a1_${b.doorX}`);
    } else if (b.doorY === 25.5) {
      addEdge(graph, doorId, `a2_${b.doorX}`);
    }
  }

  return {
    id: 'futbix-2026',
    name: 'Fut-Bix Tech & Innovation Expo 2026',
    subtitle: 'Hall A · Intelligent Digital Twin',
    venue: 'Fut-Bix Convention Center',
    dates: 'Nov 12 – 14, 2026',
    hallWidthMeters: 100,
    hallDepthMeters: 60,
    entrance: { x: 50, y: 2 },
    booths,
    facilities,
    graph,
  };
}
