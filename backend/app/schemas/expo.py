from typing import Literal
from pydantic import BaseModel, Field


BoothTier = Literal["Standard", "Premium", "Sponsor"]
BoothCategory = Literal[
    "AI & Robotics",
    "FinTech",
    "Cloud & Cybersecurity",
    "CleanTech",
    "SaaS & Enterprise",
]
BoothStatus = Literal["Open", "Demo Live", "Busy", "Available"]
FacilityType = Literal["entrance", "stage", "food", "restroom", "medical"]


class MeterBounds(BaseModel):
    minX: float
    minY: float
    maxX: float
    maxY: float


class BoothSchema(BaseModel):
    id: str
    zone: Literal["A", "B", "C", "D", "S"]
    tier: BoothTier
    bounds: MeterBounds
    heightMeters: float
    doorX: float
    doorY: float
    companyName: str
    category: BoothCategory
    status: BoothStatus
    tagline: str
    description: str
    products: list[str]
    contactEmail: str
    website: str
    accentColor: str
    visitorCount: int = 0


class FacilitySchema(BaseModel):
    id: str
    name: str
    type: FacilityType
    x: float
    y: float
    description: str


class NavNodeSchema(BaseModel):
    id: str
    x: float
    y: float
    label: str | None = None
    boothId: str | None = None
    isIntersection: bool = False


class NavEdgeTarget(BaseModel):
    to: str
    weight: float


class NavGraphSchema(BaseModel):
    nodes: dict[str, NavNodeSchema]
    adjacency: dict[str, list[NavEdgeTarget]]


class ExpoEventSchema(BaseModel):
    id: str
    name: str
    subtitle: str
    venue: str
    dates: str
    hallWidthMeters: float
    hallDepthMeters: float
    entrance: dict[str, float]
    booths: list[BoothSchema]
    facilities: list[FacilitySchema]
    graph: NavGraphSchema


class RouteRequest(BaseModel):
    event_id: str = "futbix-2026"
    start_node_id: str = "fac_fac-entrance"
    stop_booth_ids: list[str] = Field(min_length=1)


class RouteStepSchema(BaseModel):
    instruction: str
    distanceMeters: float
    from_point: dict[str, float]
    to_point: dict[str, float]


class ComputedRouteSchema(BaseModel):
    nodeIds: list[str]
    coordinates: list[list[float]]
    totalDistanceMeters: float
    estimatedWalkSeconds: int
    steps: list[RouteStepSchema]
    orderedStopIds: list[str]


class AssistantChatRequest(BaseModel):
    event_id: str = "futbix-2026"
    message: str


class AssistantChatResponse(BaseModel):
    reply: str
    recommendedBoothIds: list[str]
