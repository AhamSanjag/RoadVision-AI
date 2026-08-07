from fastapi import FastAPI, Depends, Query, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import Column, Integer, String, Float, DateTime, create_engine
from sqlalchemy.orm import declarative_base, sessionmaker, Session
from geopy.geocoders import Nominatim
import datetime
import math
import urllib.request
import random
import json

# ==========================================
# 1. DATABASE CONFIGURATION & INFRASTRUCTURE
# ==========================================
DATABASE_URL = "sqlite:///./roadpulse_live.db"
Base = declarative_base()

class Hazard(Base):
    __tablename__ = "road_detections"
    id = Column(Integer, primary_key=True, index=True)
    hazard_type = Column(String, index=True)
    severity = Column(Float)
    confidence = Column(Float)
    timestamp = Column(DateTime, default=datetime.datetime.utcnow)
    latitude = Column(Float, index=True)
    longitude = Column(Float, index=True)

engine = create_engine(DATABASE_URL, connect_args={"check_same_thread": False})
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
Base.metadata.create_all(bind=engine)

def get_db():
    db = SessionLocal()
    try: 
        yield db
    finally: 
        db.close()

# ==========================================
# 2. INITIALIZE FASTAPI CORE & CORS MANAGEMENT
# ==========================================
app = FastAPI(title="RoadVision AI - Production Engine")
geolocator = Nominatim(user_agent="roadvision_btech_project_production")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Mathematical Engine: Great-circle distance calculations
def calculate_haversine_distance(lat1, lon1, lat2, lon2):
    R = 6371.0  # Earth's radius in kilometers
    
    rad_lat1, rad_lon1 = math.radians(lat1), math.radians(lon1)
    rad_lat2, rad_lon2 = math.radians(lat2), math.radians(lon2)
    
    dlon = rad_lon2 - rad_lon1
    dlat = rad_lat2 - rad_lat1
    
    a = math.sin(dlat / 2)**2 + math.cos(rad_lat1) * math.cos(rad_lat2) * math.sin(dlon / 2)**2
    c = 2 * math.atan2(math.sqrt(a), math.sqrt(1 - a))
    
    return round(R * c, 3)

# ==========================================
# 3. PURE LIVE GEOCODING (ALL-INDIA BOUND)
# ==========================================
@app.get("/api/v1/navigate/autocomplete")
def location_autocomplete(q: str = ""):
    if len(q) < 3: return {"results": []}
    
    try:
        # Locked strictly to India, limiting results to highest relevance
        locations = geolocator.geocode(q, exactly_one=False, limit=5, country_codes='in')
        if locations:
            return {"results": [{"id": f"loc_{l.latitude}_{l.longitude}", "name": l.address, "lat": l.latitude, "lng": l.longitude} for l in locations]}
        return {"results": []}
    except Exception as e:
        raise HTTPException(status_code=503, detail="Geocoding service unavailable.")

# ==========================================================
# 4. ALGORITHMIC ROUTE SELECTION (MULTI-PATH)
# ==========================================================
@app.post("/api/v1/navigate/compare")
def compare_routes(payload: dict, db: Session = Depends(get_db)):
    source = payload.get("source", {})
    destination = payload.get("destination", {})
    profile = payload.get("profile", "standard")
    
    lat1, lon1 = source.get("lat"), source.get("lng")
    lat2, lon2 = destination.get("lat"), destination.get("lng")
    
    if not all([lat1, lon1, lat2, lon2]):
        raise HTTPException(status_code=400, detail="Missing coordinate properties.")

    # Requesting multiple alternative paths from OSRM
    osrm_url = f"https://router.project-osrm.org/route/v1/driving/{lon1},{lat1};{lon2},{lat2}?overview=full&geometries=geojson&steps=true&alternatives=true"
    
    try:
        req = urllib.request.Request(osrm_url, headers={'User-Agent': 'RoadVisionAI/1.0'})
        with urllib.request.urlopen(req, timeout=5) as response:
            osrm_data = json.loads(response.read().decode())
            
        if not osrm_data.get("routes"):
            raise Exception("No routes found.")
            
    except Exception as e:
        raise HTTPException(status_code=502, detail=f"OSRM Routing failed: {str(e)}")

    database_hazards = db.query(Hazard).all()
    actionable_routes = []

    # Process EVERY route OSRM returns to find the smartest one
    for idx, route in enumerate(osrm_data["routes"][:3]): # Max 3 routes
        geojson_coordinates = route["geometry"]["coordinates"]
        street_snapped_path = [{"lat": pt[1], "lng": pt[0]} for pt in geojson_coordinates]
        true_distance_km = round(route["distance"] / 1000, 1)
        true_duration_min = max(2, int(route["duration"] / 60))
        

        hazard_indices = []
        encountered_hazard_ids = set()

        for path_idx, path_node in enumerate(street_snapped_path):
            for hazard in database_hazards:
                dist = calculate_haversine_distance(
                    path_node["lat"], path_node["lng"], 
                    hazard.latitude, hazard.longitude
                )
                if dist <= 0.05:
                    hazard_indices.append(path_idx)
                    encountered_hazard_ids.add(hazard.id)

        total_hazards_hit = len(encountered_hazard_ids)

        if profile == 'suv':
            comfort_factor, time_per_hazard_sec = 1.25, 5    
        elif profile == 'comfort':
            comfort_factor, time_per_hazard_sec = 1.45, 15   
        elif profile == 'ambulance':
            comfort_factor, time_per_hazard_sec = 0.55, 8   
        else:
            comfort_factor, time_per_hazard_sec = 1.0, 10

        calculated_time_penalty_min = int((total_hazards_hit * time_per_hazard_sec) / 60)
        final_duration_min = true_duration_min + calculated_time_penalty_min
        comfort_score = max(1.0, min(10.0, round(9.6 * comfort_factor - (total_hazards_hit * 0.25), 1)))

        # --- DYNAMIC NAMING ENGINE ---
        
        # --- DYNAMIC NAMING ENGINE ---
        if total_hazards_hit == 0:
            # Route 0 gets the primary name, Route 1+ gets the alternate name
            route_name = "Optimal Smooth Path" if idx == 0 else "Scenic Smooth Bypass"
            route_desc = "Zero anomalies detected. Full structural integrity confirmed."
        elif total_hazards_hit < 3:
            route_name = "Adaptive Minor Deviation"
            route_desc = "Minor road surface anomalies identified; path adjusted."
        elif comfort_score > 7:
            route_name = "Comfort-Prioritized Route"
            route_desc = "Higher distance, but optimized for minimal impact."
        else:
            route_name = "Emergency Structural Bypass"
            route_desc = "High anomaly density detected. Critical deviation active."
        # -----------------------------

        actionable_routes.append({
            "route_id": f"route_{idx}",
            "name": route_name,           # Now dynamic!
            "description": route_desc,    # Now dynamic!
            "metrics": {
                "distance_km": true_distance_km,
                "duration_min": final_duration_min,
                "comfort_score": comfort_score
            },
            "hazards_encountered": total_hazards_hit,
            "path_coordinates": street_snapped_path,
            "hazard_indices": list(set(hazard_indices))
        })

    # Sort routes: If Ambulance, prioritize fewest hazards. Otherwise, prioritize fastest time.
    if profile == 'ambulance':
        actionable_routes.sort(key=lambda x: x["hazards_encountered"])
    else:
        actionable_routes.sort(key=lambda x: x["metrics"]["duration_min"])

    return {"status": "success", "actionable_routes": actionable_routes}

# ==========================================
# 5. HEATMAP LOG ENGINE
# ==========================================
@app.get("/api/v1/heatmap/tiles")
def get_heatmap_tiles(db: Session = Depends(get_db)):
    try: hazards = db.query(Hazard).all()
    except Exception: hazards = []
    return {
        "layer_data": {
            "features": [{
                "properties": {"hazard_type": h.hazard_type, "severity": h.severity, "alert_message": "Live Anomaly Data Entry"},
                "geometry": {"coordinates": [h.longitude, h.latitude]}
            } for h in hazards]
        }
    }

# ==========================================
# LIVE TELEMETRY FEED (DASHBOARD MONITOR)
# ==========================================
@app.get("/api/v1/telemetry/live")
def get_live_telemetry(db: Session = Depends(get_db)):
    # FIX: Removed .limit(6) so the frontend receives the entire video timeline!
    all_hazards = db.query(Hazard).order_by(Hazard.timestamp.desc()).all()
    
    return {
        "logs": [{
            "id": h.id,
            "type": h.hazard_type,
            "confidence": round(h.confidence * 100, 1),
            "time": str(h.timestamp.hour * 3600 + h.timestamp.minute * 60 + h.timestamp.second),
            "lat": round(h.latitude, 5),
            "lng": round(h.longitude, 5)
        } for h in all_hazards]
    }