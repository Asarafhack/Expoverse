<div align="center">
  <img src="mobile/assets/icon/expoverse_icon.png" alt="ExpoVerse Logo" width="110" height="110" />
  <h1>ExpoVerse</h1>
  <p><strong>Intelligent Exhibition Digital Twin &amp; Indoor Wayfinding Platform</strong></p>
  <p>
    <em>3D Architectural Venue Twin · Satellite &amp; CAD Blueprint Views · Turn-by-Turn A* Navigation · Cross-Platform Web, API &amp; Mobile</em>
  </p>

  <p>
    <img src="https://img.shields.io/badge/Frontend-React_19_%2B_Three.js_%2B_MapLibre-06B6D4?style=for-the-badge&logo=react&logoColor=white" alt="Frontend" />
    <img src="https://img.shields.io/badge/Backend-FastAPI_%2B_Python_3.12-10B981?style=for-the-badge&logo=fastapi&logoColor=white" alt="Backend" />
    <img src="https://img.shields.io/badge/Mobile-Flutter_%2B_Android-2563EB?style=for-the-badge&logo=flutter&logoColor=white" alt="Mobile" />
    <img src="https://img.shields.io/badge/License-Proprietary-0A192F?style=for-the-badge" alt="License" />
  </p>
</div>

---

## Overview

**ExpoVerse** is a multi-tenant, commercial-ready **Exhibition Digital Twin and Indoor Navigation Suite** engineered for trade shows, conventions, and large-scale expos by **Asaraf Ali A** ([@Asarafhack](https://github.com/Asarafhack)). Built on a deterministic meter-accurate spatial grid (`100m × 60m` parametric hall engine), ExpoVerse unifies a **3D Daylight Exhibition Twin**, a **Real-Time Satellite & Radius Map**, an **Architectural CAD Blueprint**, and an **Offline-First Mobile Companion** under one shared coordinate and routing schema.

---

## Key Capabilities

### 1. Multi-Mode Visual Digital Twin
* **3D Architectural Walk-Through:** Sunlit exhibition hall rendered in Three.js (`@react-three/fiber`) featuring overhead company fascia nameboards (`A-01` to `D-24`), double-deck sponsor islands (`S-01` to `S-04`), structural dimensions, and seamless switching between **Bird's-Eye Overview** and **Eye-Level Street View**.
* **Satellite & Street Map Overlay:** Geo-anchored ESRI World Imagery and OpenStreetMap base layers with dynamic zoom radius rings (`25m`, `50m`, `100m`, `250m`).
* **Architectural CAD Blueprint:** High-contrast `#0A192F` engineering floorplan displaying `1m` / `5m` metric grids, aisle widths, door swings, live user position, and one-click PNG sheet export.

### 2. Google Maps–Style Indoor Navigation
* **Sub-2ms A* Pathfinding:** Graph-based walkway routing across Central Boulevard, cross-aisles, and booth entrances with turn-by-turn human-readable directions and distance/walk-time estimates.
* **Multi-Booth Tour Optimization:** Nearest-Neighbor route ordering for visitors planning multi-stop booth itineraries.
* **Live Walk & Sensor Fusion:** Desktop walk simulator (`1.4 m/s`) and mobile sensor fusion combining GPS anchoring, compass heading, step pedometer dead-reckoning, Snap-to-Aisle map-matching, and QR booth recalibration.

### 3. Visitor & Organizer Workflows
* **Visitor Experience (Web & Android):** Animated brand splash, Entrance Arch location onboarding, instant booth/category search, 1-tap facility quick-pills (**Café**, **Restrooms**, **Main Gate**, **Medical**, **Main Stage**), AI Exhibition Concierge, and a timed **Pre-Visit Itinerary Planner**.
* **Organizer Portal:** Manage booth assignments, exhibitor metadata, sponsorship tiers, live booth status (`Open` / `Demo Live`), and event floor layouts without hardcoding to a single venue.

---

## System Architecture

```text
┌─────────────────────────────────────────────────────────────────────────┐
│                         EXPOVERSE UNIFIED SCHEMA                        │
│      Parametric Meter Grid (100m × 60m) · GeoJSON · A* Walkway Graph    │
└───────────────┬─────────────────────┬─────────────────────┬─────────────┘
                │                     │                     │
                ▼                     ▼                     ▼
┌───────────────────────┐ ┌───────────────────────┐ ┌─────────────────────┐
│   WEB APPLICATION     │ │    REST API ENGINE    │ │     MOBILE APP      │
│   React 19 + Vite     │ │   Python + FastAPI    │ │   Flutter (Dart)    │
│   Three.js / R3F      │ │   Pydantic v2         │ │   Offline 3D/CAD    │
│   MapLibre GL JS      │ │   A* & TSP Router     │ │   GPS + Compass     │
│   CAD Canvas Export   │ │   AI Concierge API    │ │   QR & Visit Plan   │
└───────────────────────┘ └───────────────────────┘ └─────────────────────┘
```

---

## Repository Structure

```text
expoverse/
├── web/                         # React + TypeScript + Three.js + MapLibre web platform
│   ├── src/
│   │   ├── components/          # RealisticVenue3D, MapTwin, BlueprintCanvas, HUD, OrganizerPortal
│   │   ├── data/                # Parametric Fut-Bix 2026 demo dataset (36 booths, 5 facilities)
│   │   ├── engine/              # Planar meter projection & client-side A* router
│   │   └── types/               # Strict TypeScript domain contracts
├── backend/                     # Python FastAPI service & spatial layout generator
│   ├── app/
│   │   ├── api/v1/              # /events, /booths.geojson, /route, /assistant/chat
│   │   ├── services/            # Parametric layout generator & server-side A* pathfinder
│   │   └── schemas/             # Pydantic request/response models
│   └── tests/                   # Pytest verification suite
└── mobile/                      # Cross-platform Flutter mobile application
    ├── lib/
    │   ├── core/                # API client & indoor GPS/compass/pedometer positioning
    │   ├── data/                # Offline 36-booth layout & A* routing engine
    │   ├── features/            # Onboarding, 3D/CAD Map Twin, Directory, QR, Visit Planner, Auth
    │   └── shared/              # Custom vector ExpoVerse logo & theme components
    └── android/                 # Android build configuration & adaptive launcher icons
```

---

## Quick Start

### 1. Web Application (`http://localhost:5173`)

```bash
cd web
npm install
npm run dev
```

### 2. Backend API (`http://localhost:8000`)

```bash
cd backend
python -m venv .venv
# Windows: .venv\Scripts\activate | macOS/Linux: source .venv/bin/activate
pip install -r requirements.txt uvicorn
uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```

Interactive API documentation is available at `http://localhost:8000/docs`.

### 3. Mobile Application (Android)

```bash
cd mobile
flutter pub get
flutter build apk --debug
```

The compiled debug package outputs to `mobile/build/app/outputs/flutter-apk/ExpoVerse-v1.0.0-debug.apk`.

---

## Testing

| Suite | Command | Coverage |
| --- | --- | --- |
| **Web Build & Typecheck** | `cd web && npm run build` | TypeScript strict checks & Vite production bundle |
| **Backend API & Routing** | `cd backend && pytest -v` | GeoJSON layout integrity, 36-booth reachability & TSP tour routing |
| **Mobile Static & Widget** | `cd mobile && flutter analyze && flutter test` | Dart static analysis & onboarding widget verification |

---

<div align="center">
  <sub>Built by <strong>Asaraf Ali A</strong> (<a href="https://github.com/Asarafhack">@Asarafhack</a>)</sub>
</div>
