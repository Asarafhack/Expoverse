export type BoothTier = 'Standard' | 'Premium' | 'Sponsor';

export type BoothCategory =
  | 'AI & Robotics'
  | 'FinTech'
  | 'Cloud & Cybersecurity'
  | 'CleanTech'
  | 'SaaS & Enterprise';

export type BoothStatus = 'Open' | 'Demo Live' | 'Busy' | 'Available';

export interface MeterBounds {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
}

export interface Booth {
  id: string;
  zone: 'A' | 'B' | 'C' | 'D' | 'S';
  tier: BoothTier;
  bounds: MeterBounds;
  heightMeters: number;
  doorX: number;
  doorY: number;
  companyName: string;
  category: BoothCategory;
  status: BoothStatus;
  tagline: string;
  description: string;
  products: string[];
  contactEmail: string;
  website: string;
  accentColor: string;
  visitorCount: number;
}

export type FacilityType = 'entrance' | 'stage' | 'food' | 'restroom' | 'medical';

export interface Facility {
  id: string;
  name: string;
  type: FacilityType;
  x: number;
  y: number;
  description: string;
}

export interface NavNode {
  id: string;
  x: number;
  y: number;
  label?: string;
  boothId?: string;
  isIntersection?: boolean;
}

export interface NavEdge {
  from: string;
  to: string;
  weight: number; // Euclidean distance in meters
}

export interface NavGraph {
  nodes: Record<string, NavNode>;
  adjacency: Record<string, Array<{ to: string; weight: number }>>;
}

export interface RouteStep {
  instruction: string;
  distanceMeters: number;
  from: { x: number; y: number };
  to: { x: number; y: number };
}

export interface ComputedRoute {
  nodeIds: string[];
  coordinates: Array<[number, number]>; // GeoJSON [lng, lat]
  meterPoints: Array<{ x: number; y: number }>;
  totalDistanceMeters: number;
  estimatedWalkSeconds: number;
  steps: RouteStep[];
  orderedStopIds: string[];
}

export interface ExpoEvent {
  id: string;
  name: string;
  subtitle: string;
  venue: string;
  dates: string;
  hallWidthMeters: number;
  hallDepthMeters: number;
  entrance: { x: number; y: number };
  booths: Booth[];
  facilities: Facility[];
  graph: NavGraph;
}
