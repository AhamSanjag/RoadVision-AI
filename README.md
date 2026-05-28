# RoadVision AI 🚗🛣️
> **Suspension-Aware Real-Time Telemetry & Geospatial Navigation Platform**

RoadVision AI is an intelligent full-stack navigation utility engineered to address the critical blind spots of traditional GPS mapping engines. While standard navigation systems route vehicles strictly based on travel duration or distance metrics, RoadVision AI cross-references high-definition street geometry with a localized surface-anomaly database to dynamically compute route passenger comfort indices adjusted directly to the vehicle's specific suspension stiffness parameters.

---

## 🚀 Key Innovation Highlights
* **Dynamic Multi-Segment Spatial Pathing:** Replaces cluttered duplicate alternate routing layouts with a single high-fidelity map polyline track. The client dynamically transitions path rendering states—drawing solid emerald green across pristine roads and shifting to high-visibility dashed neon yellow/orange alerts right over localized pothole density zones.
* **Vehicle Suspension Profiling Engine:** Adapts arrival metrics and comfort scores dynamically based on the mechanical threshold of distinct chassis states: Standard Sedan, high-clearance SUV/Jeep, structurally vulnerable emergency Ambulances, or Comfort-First safety limits.
* **Live Global Geocoding Autocomplete:** Integrates an unauthenticated lookup pipeline securely bound to the OpenStreetMap Nominatim API cluster for fast, text-to-coordinate global address translation.
* **Haversine Proximity Filter:** Executes localized mathematical bounding scans (60-meter operational radius) point-by-point along complex OSRM routing coordinates to intercept exact database hazard models in real-time.

---

## 🛠️ Tech Stack & Decoupled Architecture

### Frontend Client Layer
* **Framework:** Next.js (React Framework, using Turbopack compiler)
* **Styling Wrapper:** Tailwind CSS
* **Geospatial Rendering Layout:** Leaflet JS engine (running on a non-authenticated CartoDB Dark Matter map canvas)

### Backend Service API Layer
* **Framework:** Python FastAPI (Running on high-performance local network port 8000)
* **Routing Compute Engine:** Open Source Routing Machine (OSRM) Full GeoJSON Interface API
* **Relational Database Node:** SQLite3 managed via SQLAlchemy Object Relational Mapper (ORM)

---

## 📂 Project Repository Directory Tree
```text
RoadVision-AI/
├── frontend/             # Next.js web interface layer
│   ├── src/
│   │   └── app/
│   │       ├── globals.css
│   │       ├── layout.tsx
│   │       └── page.tsx  # Interactive Map UI, Autocomplete, and Telemetry Panel
│   ├── package.json
│   └── tsconfig.json
├── backend/              # FastAPI automation engine
│   └── app/
│       ├── main.py       # Core API, Haversine filters, OSRM interfaces, and Geocoders
│       ├── seed_db.py    # Mock BharatPothole dataset seeding automation script
│       └── requirements.txt
└── .gitignore            # Production-grade deployment exclusion boundaries
