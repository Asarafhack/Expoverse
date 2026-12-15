from fastapi import APIRouter, HTTPException
from app.schemas.expo import (
    AssistantChatRequest,
    AssistantChatResponse,
    BoothSchema,
    ComputedRouteSchema,
    ExpoEventSchema,
    RouteRequest,
)
from app.services.layout_generator import booths_geojson, generate_futbix_event
from app.services.pathfinder import compute_multi_stop_route

router = APIRouter()

# In-memory event store initialized with Fut-Bix Tech & Innovation Expo 2026
_EVENTS: dict[str, ExpoEventSchema] = {"futbix-2026": generate_futbix_event()}


@router.get("/events", response_model=list[dict])
def list_events():
    return [
        {
            "id": ev.id,
            "name": ev.name,
            "subtitle": ev.subtitle,
            "venue": ev.venue,
            "dates": ev.dates,
            "boothCount": len(ev.booths),
        }
        for ev in _EVENTS.values()
    ]


@router.get("/events/{event_id}", response_model=ExpoEventSchema)
def get_event(event_id: str):
    ev = _EVENTS.get(event_id)
    if not ev:
        raise HTTPException(status_code=404, detail="Event not found")
    return ev


@router.get("/events/{event_id}/booths.geojson")
def get_booths_geojson(event_id: str):
    ev = _EVENTS.get(event_id)
    if not ev:
        raise HTTPException(status_code=404, detail="Event not found")
    return booths_geojson(ev)


@router.patch("/events/{event_id}/booths/{booth_id}", response_model=BoothSchema)
def update_booth(event_id: str, booth_id: str, payload: BoothSchema):
    ev = _EVENTS.get(event_id)
    if not ev:
        raise HTTPException(status_code=404, detail="Event not found")
    for i, b in enumerate(ev.booths):
        if b.id == booth_id:
            ev.booths[i] = payload
            return payload
    raise HTTPException(status_code=404, detail="Booth not found")


@router.post("/route", response_model=ComputedRouteSchema)
def compute_route(req: RouteRequest):
    ev = _EVENTS.get(req.event_id)
    if not ev:
        raise HTTPException(status_code=404, detail="Event not found")

    stops: list[tuple[str, str, str]] = []
    for bid in req.stop_booth_ids:
        booth = next((b for b in ev.booths if b.id == bid), None)
        if not booth:
            raise HTTPException(status_code=404, detail=f"Booth {bid} not found")
        stops.append((booth.id, f"door_{booth.id}", f"Booth {booth.id} ({booth.companyName})"))

    route = compute_multi_stop_route(ev.graph, req.start_node_id, stops)
    if not route:
        raise HTTPException(status_code=400, detail="Could not compute route")
    return route


@router.post("/assistant/chat", response_model=AssistantChatResponse)
def assistant_chat(req: AssistantChatRequest):
    ev = _EVENTS.get(req.event_id)
    if not ev:
        raise HTTPException(status_code=404, detail="Event not found")

    q = req.message.lower()
    matched = [
        b
        for b in ev.booths
        if q in b.companyName.lower()
        or q in b.category.lower()
        or q in b.tagline.lower()
        or any(q in p.lower() for p in b.products)
    ]
    if not matched:
        matched = [b for b in ev.booths if b.tier == "Sponsor"][:3]
        return AssistantChatResponse(
            reply=f"Here are our featured Sponsor booths at {ev.name}. Try asking about AI, FinTech, Cybersecurity, or CleanTech!",
            recommendedBoothIds=[b.id for b in matched],
        )

    return AssistantChatResponse(
        reply=f"Found {len(matched)} matching exhibitor(s) for '{req.message}'.",
        recommendedBoothIds=[b.id for b in matched[:5]],
    )
