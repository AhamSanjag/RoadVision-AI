'use client';

import React, { useState, useEffect, useRef } from 'react';

declare global {
  interface Window {
    L: any;
  }
}

export default function RoadGuardDashboard() {
  const [activeMenu, setActiveMenu] = useState<'hud' | 'planner' | 'queue' | 'settings'>('planner');
  
  // State for Source (Starting Point)
  const [sourceText, setSourceText] = useState('Kempegowda International Airport');
  const [sourceSuggestions, setSourceSuggestions] = useState<any[]>([]);
  const [selectedSource, setSelectedSource] = useState<any>({
    name: 'Kempegowda International Airport', lat: 13.1986, lng: 77.7066
  });

  // State for Destination (Ending Point)
  const [destText, setDestText] = useState('Sir M. Visvesvaraya Institute of Technology');
  const [destSuggestions, setDestSuggestions] = useState<any[]>([]);
  const [selectedDest, setSelectedDest] = useState<any>({
    name: 'Sir M. Visvesvaraya Institute of Technology', lat: 13.1610, lng: 77.6083
  });
  
  const [activeProfile, setActiveProfile] = useState<'sedan' | 'suv' | 'ambulance' | 'comfort'>('suv');
  const [routes, setRoutes] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);

  // Map HUD Tracking State Modifiers
  const [activeRouteId, setActiveRouteId] = useState<string | null>(null);
  
  // Leaflet Map Instance References
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<any>(null);
  const routeLineRef = useRef<any>(null);
  const markersRef = useRef<any[]>([]);

  // Initialize Native Leaflet Element on Mount
  useEffect(() => {
    if (!mapContainerRef.current || mapRef.current) return;

    const L = window.L;
    if (!L) return;

    // Initialize map focused over Bengaluru region
    mapRef.current = L.map(mapContainerRef.current, {
      center: [13.1610, 77.6083],
      zoom: 11,
      zoomControl: false
    });

    // Inject gorgeous, premium dark-mode map tiles (CartoDB Dark Matter) completely free with no tokens
    L.tileLayer('https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png', {
      attribution: '© OpenStreetMap contributors © CARTO',
      subdomains: 'abcd',
      maxZoom: 20
    }).addTo(mapRef.current);

    return () => {
      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
      }
    };
  }, []);

  const handleSourceSearch = async (val: string) => {
    setSourceText(val);
    if (val.length < 3) { setSourceSuggestions([]); return; }
    try {
      const response = await fetch(`http://localhost:8000/api/v1/navigate/autocomplete?q=${encodeURIComponent(val)}`);
      const data = await response.json();
      setSourceSuggestions(data.results || []);
    } catch (e) { console.error(e); }
  };

  const handleDestSearch = async (val: string) => {
    setDestText(val);
    if (val.length < 3) { setDestSuggestions([]); return; }
    try {
      const response = await fetch(`http://localhost:8000/api/v1/navigate/autocomplete?q=${encodeURIComponent(val)}`);
      const data = await response.json();
      setDestSuggestions(data.results || []);
    } catch (e) { console.error(e); }
  };

  const handleCalculateRoutes = async () => {
    setLoading(true);
    setActiveRouteId(null); 
    try {
      const response = await fetch("http://localhost:8000/api/v1/navigate/compare", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ source: selectedSource, destination: selectedDest, profile: activeProfile })
      });
      const data = await response.json();
      if (data.actionable_routes) setRoutes(data.actionable_routes);
    } catch (e) {
      alert("FastAPI backend connection unreachable. Run Uvicorn on port 8000.");
    } finally { setLoading(false); }
  };

  const triggerMapRoutePlotting = (routeObj: any) => {
    setActiveRouteId(routeObj.route_id);
    const map = mapRef.current;
    const L = window.L;
    if (!map || !L) return;

    // Remove old route lines if they exist
    if (routeLineRef.current) {
      map.removeLayer(routeLineRef.current);
    }
    
    // Clear previous pinpoint markers
    markersRef.current.forEach(m => map.removeLayer(m));
    markersRef.current = [];

    // Map coordinates conversion from backend objects to Leaflet tuple standard [lat, lng] format arrays
    const pathCoords = routeObj.path_coordinates.map((pt: any) => [Number(pt.lat), Number(pt.lng)]);

    // Draw the new dynamic path polyline track with premium GPS tracking precision rules
    routeLineRef.current = L.polyline(pathCoords, {
      color: routeObj.color === 'green' ? '#10b981' : '#efc200',
      weight: 6,
      opacity: 0.95,
      lineJoin: 'round',    // Eliminates sharp intersection corner spikes
      lineCap: 'round',     // Gives terminal edges a clean rounded finish
      smoothFactor: 1.0,    // Forces Leaflet to preserve maximum point density from OSRM
      noClip: true          // Prevents rendering glitch line artifacts at viewport edges
    }).addTo(map);

    // Drop clean custom source and destination pins
    const sourceMarker = L.marker([selectedSource.lat, selectedSource.lng]).addTo(map);
    const destMarker = L.marker([selectedDest.lat, selectedDest.lng]).addTo(map);

    markersRef.current.push(sourceMarker, destMarker);

    // Smoothly pan and fit map view to cleanly contain the full length of the route track
    map.fitBounds(routeLineRef.current.getBounds(), { padding: [50, 50] });
  };

  return (
    <div className="min-h-screen w-screen bg-[#031427] text-[#d3e4fe] flex overflow-hidden antialiased font-sans">
      
      {/* LEFT SIDEBAR NAVIGATION */}
      <nav className="hidden md:flex bg-[#102034] w-64 fixed left-0 top-0 h-screen border-r border-[#45464d]/40 flex-col p-4 gap-2 z-50">
        <div className="mb-8 px-2 flex items-center gap-3">
          <div className="w-8 h-8 rounded bg-[#efc200] flex items-center justify-center font-bold text-slate-950 font-mono text-lg shadow-md">Ω</div>
          <div>
            <h1 className="text-md font-black tracking-tight text-[#efc200] font-sans uppercase">Command Center</h1>
            <p className="text-[10px] uppercase tracking-widest text-[#c6c6cd] font-semibold font-mono">India Infra Live</p>
          </div>
        </div>

        <div className="flex-1 flex flex-col gap-1.5">
          {[
            { id: 'hud', n: 'Dashboard Monitor', i: 'grid_view' },
            { id: 'planner', n: 'Route Planner AI', i: 'route' },
            { id: 'queue', n: 'Repairs Registry', i: 'analytics' },
            { id: 'settings', n: 'System Settings', i: 'settings' }
          ].map((m) => (
            <button
              key={m.id}
              onClick={() => setActiveMenu(m.id as any)}
              className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl text-xs font-semibold tracking-wide transition-all ${activeMenu === m.id ? 'bg-[#0566d9] text-white font-bold border border-white/10' : 'text-[#c6c6cd] hover:bg-[#26364a]'}`}
            >
              <span className="material-symbols-outlined text-sm">{m.i}</span>
              {m.n}
            </button>
          ))}
        </div>
      </nav>

      {/* MAIN CONTENT AREA */}
      <main className="flex-1 flex flex-col md:ml-64 relative h-screen overflow-hidden">
        
        <header className="bg-[#031427] fixed top-0 w-full md:w-[calc(100%-16rem)] z-40 border-b border-[#45464d]/30 flex justify-between items-center px-8 h-16 shrink-0">
          <div className="flex items-center gap-3">
            <span className="text-xs font-mono text-[#c6c6cd]">Workspace</span>
            <span className="text-xs text-[#45464d]">/</span>
            <span className="text-xs font-bold font-mono text-[#efc200]">Dynamic Route Optimizer</span>
          </div>
        </header>

        <div className="flex-1 mt-16 p-6 overflow-y-auto bg-[#031427] grid grid-cols-1 xl:grid-cols-12 gap-6 w-full max-w-[1600px] mx-auto pb-12">
          
          {/* PARAMETER CONTROLS SIDE PANEL */}
          <div className="xl:col-span-4 flex flex-col gap-6 order-2 xl:order-1">
            <div className="bg-[#102034] border border-[#45464d]/30 p-5 rounded-2xl space-y-4 shadow-xl">
              <div className="flex items-center gap-2 border-b border-[#45464d]/20 pb-2.5">
                <span className="text-[#efc200] material-symbols-outlined text-md">route</span>
                <h2 className="text-xs font-bold uppercase tracking-wider font-mono text-slate-200">Parameter Configuration</h2>
              </div>

              <div className="space-y-3 relative">
                <div className="relative">
                  <label className="text-[10px] font-bold font-mono text-[#798098] uppercase tracking-widest block mb-1">Source Location</label>
                  <input type="text" value={sourceText} onChange={(e) => handleSourceSearch(e.target.value)} className="w-full bg-[#031427] border border-[#45464d]/40 rounded-xl py-2.5 px-4 text-xs font-mono text-[#efc200] outline-none" />
                  {sourceSuggestions.length > 0 && (
                    <div className="absolute left-0 right-0 mt-1 bg-[#031427] border border-[#45464d]/50 rounded-xl max-h-36 overflow-y-auto z-50 divide-y divide-[#000f21] shadow-2xl">
                      {sourceSuggestions.map((s) => (
                        <div key={s.id} onClick={() => { setSelectedSource({ name: s.name, lat: s.lat, lng: s.lng }); setSourceText(s.name); setSourceSuggestions([]); }} className="p-2.5 text-xs font-mono hover:bg-[#26364a] cursor-pointer text-slate-300 truncate">📍 {s.name}</div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="relative">
                  <label className="text-[10px] font-bold font-mono text-[#798098] uppercase tracking-widest block mb-1">Destination Location</label>
                  <input type="text" value={destText} onChange={(e) => handleDestSearch(e.target.value)} className="w-full bg-[#031427] border border-[#45464d]/40 rounded-xl py-2.5 px-4 text-xs font-mono text-slate-200 outline-none" />
                  {destSuggestions.length > 0 && (
                    <div className="absolute left-0 right-0 mt-1 bg-[#031427] border border-[#45464d]/50 rounded-xl max-h-36 overflow-y-auto z-50 divide-y divide-[#000f21] shadow-2xl">
                      {destSuggestions.map((s) => (
                        <div key={s.id} onClick={() => { setSelectedDest({ name: s.name, lat: s.lat, lng: s.lng }); setDestText(s.name); setDestSuggestions([]); }} className="p-2.5 text-xs font-mono hover:bg-[#26364a] cursor-pointer text-slate-300 truncate">📍 {s.name}</div>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              <div>
                <label className="text-[10px] font-bold font-mono text-[#798098] uppercase tracking-widest block mb-1.5">Suspension Stiffness Profile</label>
                <div className="grid grid-cols-2 gap-2">
                  {[{ id: 'sedan', name: 'Sedan' }, { id: 'suv', name: 'SUV/Jeep' }, { id: 'ambulance', name: 'Ambulance' }, { id: 'comfort', name: 'Comfort' }].map((p) => (
                    <div key={p.id} onClick={() => setActiveProfile(p.id as any)} className={`p-2 rounded-xl cursor-pointer font-mono text-xs ${activeProfile === p.id ? 'bg-[#26364a] border-b-2 border-[#efc200]' : 'bg-[#031427] border border-[#45464d]/20'}`}>
                      <p className="font-bold text-slate-200 text-center">{p.name}</p>
                    </div>
                  ))}
                </div>
              </div>

              <button onClick={handleCalculateRoutes} className="w-full bg-[#efc200] text-[#231b00] font-bold font-mono text-xs uppercase tracking-widest py-3 px-4 rounded-xl shadow-md">
                CALCULATE SAFE ROUTES
              </button>
            </div>

            {/* RECOMMENDATIONS CARDS PANELS */}
            <div className="space-y-3">
              <h3 className="text-[10px] font-bold uppercase tracking-widest font-mono text-[#798098]">Ranked Route Recommendations</h3>
              {loading && <p className="text-center py-6 text-xs font-mono text-[#798098] animate-pulse">Running live tracking data processing graphs...</p>}
              
              {!loading && routes.map((r) => (
                <div key={r.route_id} className="p-4 bg-[#102034] border border-[#45464d]/30 rounded-2xl space-y-3 shadow-xl">
                  <div className="flex justify-between items-center">
                    <h4 className="font-bold text-xs font-mono text-slate-200">{r.name}</h4>
                    <span className="text-[10px] font-mono text-emerald-400 font-bold">Comfort: {r.metrics.comfort_score}/10</span>
                  </div>
                  <p className="text-[11px] text-slate-400 font-sans leading-relaxed">{r.description}</p>
                  
                  <div className="grid grid-cols-3 pt-2 text-center font-mono text-[10px] border-t border-[#45464d]/20">
                    <div><span className="text-[8px] text-[#798098] block">DIST</span>{r.metrics.distance_km} km</div>
                    <div><span className="text-[8px] text-[#798098] block">TIME</span>{r.metrics.duration_min} min</div>
                    <div><span className="text-[8px] text-red-400 block">HAZARDS</span>{r.hazards_encountered}</div>
                  </div>

                  <button 
                    onClick={() => triggerMapRoutePlotting(r)}
                    className={`w-full font-bold font-mono text-[10px] uppercase py-2.5 rounded-xl transition-all ${activeRouteId === r.route_id ? 'bg-[#0566d9] text-white font-black' : 'bg-[#031427] border border-[#45464d]/40 text-[#efc200]'}`}
                  >
                    {activeRouteId === r.route_id ? "🎯 TELEMETRY TRACKING ENGAGED" : "📐 PLOT PATH ON REAL MAP"}
                  </button>
                </div>
              ))}
            </div>
          </div>

          {/* RIGHT COLUMN: REPLACED RESTRICTION-FREE LEAFLET CANVAS MAP */}
          <div className="xl:col-span-8 flex flex-col gap-6 order-1 xl:order-2">
            <div className="bg-[#102034] border border-[#45464d]/30 rounded-2xl p-5 flex flex-col h-[650px] shadow-2xl relative overflow-hidden">
              <div className="flex justify-between items-center border-b border-[#45464d]/20 pb-3 mb-4 shrink-0">
                <div className="space-y-0.5">
                  <p className="text-[10px] uppercase font-bold tracking-widest text-[#798098] font-mono">Live Spatial Map Matrix</p>
                  <h3 className="text-xs font-bold font-mono text-slate-200">Bengaluru Digital Twin Structural Grid</h3>
                </div>
                <span className={`w-2.5 h-2.5 rounded-full ${activeRouteId ? 'bg-emerald-500 animate-pulse' : 'bg-[#efc200]'}`}></span>
              </div>

              {/* REAL NATIVE MAP LAYERING WITHOUT ANY ACCESS KEY WALLS */}
              <div ref={mapContainerRef} className="flex-1 bg-[#000f21] border border-slate-900 rounded-xl relative overflow-hidden z-10" />

              <div className="mt-3.5 grid grid-cols-3 gap-2 font-mono text-[10px] text-slate-400 border-t border-[#45464d]/20 pt-2.5 shrink-0">
                <div className="flex items-center gap-2"><span className="w-3 h-0.5 bg-[#10b981] block rounded"></span> Smooth AI Path Detour</div>
                <div className="flex items-center gap-2"><span className="w-3 h-0.5 bg-[#efc200] border-dashed border-t block"></span> Direct Structural Vector</div>
                <div className="flex items-center gap-2"><span className="w-2 h-2 bg-red-500 rounded-full block animate-pulse"></span> Active Pothole Dense Zones</div>
              </div>
            </div>
          </div>

        </div>
      </main>
    </div>
  );
}