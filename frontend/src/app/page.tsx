'use client';

import React, { useState, useEffect, useRef } from 'react';

declare global {
  interface Window {
    L: any;
  }
}

const formatTime = (timeInSeconds: number) => {
  if (isNaN(timeInSeconds)) return "00:00";
  const m = Math.floor(timeInSeconds / 60).toString().padStart(2, '0');
  const s = Math.floor(timeInSeconds % 60).toString().padStart(2, '0');
  return `${m}:${s}`;
};

export default function RoadGuardDashboard() {
  // 1. Navigation State (Removed 'queue' / Repairs Registry)
  const [activeMenu, setActiveMenu] = useState<'hud' | 'planner' | 'settings'>('planner');
  
  // 2. Theme State (Light/Dark Mode)
  const [theme, setTheme] = useState<'dark' | 'light'>('dark');
  
  // State for Source & Destination
  const [sourceText, setSourceText] = useState('Kempegowda International Airport');
  const [sourceSuggestions, setSourceSuggestions] = useState<any[]>([]);
  const [selectedSource, setSelectedSource] = useState<any>({ name: 'Kempegowda International Airport', lat: 13.1986, lng: 77.7066 });

  const [destText, setDestText] = useState('Sir M. Visvesvaraya Institute of Technology');
  const [destSuggestions, setDestSuggestions] = useState<any[]>([]);
  const [selectedDest, setSelectedDest] = useState<any>({ name: 'Sir M. Visvesvaraya Institute of Technology', lat: 13.1610, lng: 77.6083 });
  
  const [activeProfile, setActiveProfile] = useState<'sedan' | 'suv' | 'ambulance' | 'comfort'>('suv');
  const [routes, setRoutes] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);

  // Map References
  const [activeRouteId, setActiveRouteId] = useState<string | null>(null);
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<any>(null);
  const routePolylinesRef = useRef<any[]>([]);
  const markersRef = useRef<any[]>([]);

  // =========================================================
  // PRODUCTION LIVE TELEMETRY (TIMELINE SYNC ENGINE)
  // =========================================================
  const [simState, setSimState] = useState<'stopped' | 'playing' | 'paused'>('stopped');
  const [liveLogs, setLiveLogs] = useState<any[]>([]);
  const [allBackendLogs, setAllBackendLogs] = useState<any[]>([]);
  
  const videoRef = useRef<HTMLVideoElement>(null);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);

  // 1. Fetch ALL database rows exactly once when simulation engages
  useEffect(() => {
    const fetchMasterLogs = async () => {
      try {
        const response = await fetch("http://localhost:8000/api/v1/telemetry/live");
        if (response.ok) {
          const data = await response.json();
          if (data.logs) {
            setAllBackendLogs(data.logs);
          }
        }
      } catch (e) {
        console.error("Telemetry fetch failed:", e);
      }
    };
    
    if (simState === 'playing' && allBackendLogs.length === 0) {
      fetchMasterLogs();
    }
  }, [simState, allBackendLogs.length]);

  // 2. TIMELINE SYNC ENGINE: Instantly pops logs into the UI at the exact video second
  useEffect(() => {
    if (simState === 'stopped') {
      setLiveLogs([]);
      return;
    }

    const currentPlaybackSecond = Math.floor(currentTime);
    
    // Only reveal logs that happen at or BEFORE the current video playback second
    const triggeredLogs = allBackendLogs.filter(log => {
      const logSecond = parseInt(log.time) || 0;
      return logSecond <= currentPlaybackSecond;
    });

    // Sort newest to the top, limit to 6 so it doesn't overflow the UI
    triggeredLogs.sort((a, b) => (parseInt(b.time) || 0) - (parseInt(a.time) || 0));
    setLiveLogs(triggeredLogs.slice(0, 6));
    
  }, [currentTime, allBackendLogs, simState]);

  const togglePlay = () => {
    if (!videoRef.current) return;
    if (simState === 'playing') {
      videoRef.current.pause();
      setSimState('paused');
    } else {
      videoRef.current.play();
      setSimState('playing');
    }
  };

  const handleStopSimulation = () => {
    setSimState('stopped');
    setLiveLogs([]);
    if (videoRef.current) {
      videoRef.current.pause();
      videoRef.current.currentTime = 0;
    }
  };

  const handleSeek = (e: React.ChangeEvent<HTMLInputElement>) => {
    const newTime = Number(e.target.value);
    if (videoRef.current) {
      videoRef.current.currentTime = newTime;
      setCurrentTime(newTime);
    }
  };

  // Map Engine Configurations
  useEffect(() => {
    if (activeMenu !== 'planner' || !mapContainerRef.current) return;
    if (mapRef.current) return;

    const L = window.L;
    if (!L) return;

    mapRef.current = L.map(mapContainerRef.current, {
      center: [13.1610, 77.6083],
      zoom: 11,
      zoomControl: false
    });

    const tileUrl = theme === 'dark' 
      ? 'https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png'
      : 'https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png';

    L.tileLayer(tileUrl, {
      attribution: '© OpenStreetMap contributors © CARTO',
      subdomains: 'abcd',
      maxZoom: 20
    }).addTo(mapRef.current);

    if (routes.length > 0 && activeRouteId) {
      const activeRoute = routes.find(r => r.route_id === activeRouteId);
      if (activeRoute) triggerMapRoutePlotting(activeRoute);
    }

    return () => {
      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
      }
    };
  }, [activeMenu, theme]);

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

    routePolylinesRef.current.forEach(layer => map.removeLayer(layer));
    routePolylinesRef.current = [];
    markersRef.current.forEach(m => map.removeLayer(m));
    markersRef.current = [];

    const rawCoords = routeObj.path_coordinates;
    const hazardIndices = new Set(routeObj.hazard_indices || []);

    if (!rawCoords || rawCoords.length === 0) return;

    let currentSegment: any[] = [];
    let isCurrentSegmentHazardous = hazardIndices.has(0);

    for (let i = 0; i < rawCoords.length; i++) {
      const node = [Number(rawCoords[i].lat), Number(rawCoords[i].lng)];
      const nodeIsHazardous = hazardIndices.has(i);

      if (nodeIsHazardous !== isCurrentSegmentHazardous && currentSegment.length > 0) {
        currentSegment.push(node);
        const poly = L.polyline(currentSegment, {
          color: isCurrentSegmentHazardous ? '#efc200' : '#10b981',
          weight: 6,
          opacity: isCurrentSegmentHazardous ? 1.0 : 0.9,
          dashArray: isCurrentSegmentHazardous ? '8, 12' : undefined,
          lineJoin: 'round',
          lineCap: 'round',
          smoothFactor: 1.0,
          noClip: true
        }).addTo(map);

        routePolylinesRef.current.push(poly);
        currentSegment = [node];
        isCurrentSegmentHazardous = nodeIsHazardous;
      } else {
        currentSegment.push(node);
      }
    }

    if (currentSegment.length > 1) {
      const poly = L.polyline(currentSegment, {
        color: isCurrentSegmentHazardous ? '#efc200' : '#10b981',
        weight: 6,
        opacity: isCurrentSegmentHazardous ? 1.0 : 0.9,
        dashArray: isCurrentSegmentHazardous ? '8, 12' : undefined,
        lineJoin: 'round',
        lineCap: 'round',
        smoothFactor: 1.0,
        noClip: true
      }).addTo(map);
      routePolylinesRef.current.push(poly);
    }

    const startIcon = L.divIcon({
      className: 'custom-div-icon',
      html: `<div style="background-color: #10b981; width: 16px; height: 16px; border-radius: 50%; border: 3px solid white; box-shadow: 0 0 10px rgba(16, 185, 129, 0.8);"></div>`,
      iconSize: [16, 16], iconAnchor: [8, 8]
    });

    const endIcon = L.divIcon({
      className: 'custom-div-icon',
      html: `<div style="background-color: #ef4444; width: 16px; height: 16px; border-radius: 50%; border: 3px solid white; box-shadow: 0 0 10px rgba(239, 68, 68, 0.8);"></div>`,
      iconSize: [16, 16], iconAnchor: [8, 8]
    });

    const sourceMarker = L.marker([selectedSource.lat, selectedSource.lng], { icon: startIcon }).addTo(map);
    const destMarker = L.marker([selectedDest.lat, selectedDest.lng], { icon: endIcon }).addTo(map);
    markersRef.current.push(sourceMarker, destMarker);

    if (routePolylinesRef.current.length > 0) {
      const group = new L.FeatureGroup(routePolylinesRef.current);
      map.fitBounds(group.getBounds(), { padding: [50, 50] });
    }
  };

  // Theme variable classes for easy switching
  const bgMain = theme === 'dark' ? 'bg-[#031427]' : 'bg-slate-50';
  const textMain = theme === 'dark' ? 'text-[#d3e4fe]' : 'text-slate-900';
  const panelBg = theme === 'dark' ? 'bg-[#102034]' : 'bg-white';
  const panelBorder = theme === 'dark' ? 'border-[#45464d]/30' : 'border-slate-200';
  const textMuted = theme === 'dark' ? 'text-slate-400' : 'text-slate-500';
  const textHighlight = theme === 'dark' ? 'text-slate-200' : 'text-slate-800';
  const navHover = theme === 'dark' ? 'hover:bg-[#26364a]' : 'hover:bg-slate-100';

  return (
    <div className={`min-h-screen w-screen flex overflow-hidden antialiased font-sans transition-colors duration-300 ${bgMain} ${textMain}`}>
      
      {/* LEFT SIDEBAR NAVIGATION */}
      <nav className={`hidden md:flex w-64 fixed left-0 top-0 h-screen border-r flex-col p-4 gap-2 z-50 ${panelBg} ${panelBorder}`}>
        <div className="mb-8 px-2 flex items-center gap-3">
          <div className="w-8 h-8 rounded bg-[#efc200] flex items-center justify-center font-bold text-slate-950 font-mono text-xs shadow-md">RV</div>
          <div>
            <h1 className={`text-sm font-black tracking-tight text-[#efc200] font-sans uppercase`}>RoadVision AI</h1>
            <p className={`text-[10px] uppercase tracking-widest font-semibold font-mono ${textMuted}`}>Telemetry Matrix</p>
          </div>
        </div>

        <div className="flex-1 flex flex-col gap-1.5">
          {[
            { id: 'hud', n: 'Dashboard Monitor', i: 'grid_view' },
            { id: 'planner', n: 'Route Planner AI', i: 'route' },
            { id: 'settings', n: 'System Settings', i: 'settings' }
          ].map((m) => (
            <button
              key={m.id}
              onClick={() => setActiveMenu(m.id as any)}
              className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl text-xs font-semibold tracking-wide transition-all ${
                activeMenu === m.id 
                  ? 'bg-[#0566d9] text-white font-bold border border-white/10' 
                  : `${textMuted} ${navHover}`
              }`}
            >
              <span className="material-symbols-outlined text-sm">{m.i}</span>
              {m.n}
            </button>
          ))}
        </div>
      </nav>

      {/* MAIN CONTENT AREA */}
      <main className="flex-1 flex flex-col md:ml-64 relative h-screen overflow-hidden">
        
        <header className={`fixed top-0 w-full md:w-[calc(100%-16rem)] z-40 border-b flex justify-between items-center px-8 h-16 shrink-0 ${bgMain} ${panelBorder}`}>
          <div className="flex items-center gap-3">
            <span className={`text-xs font-mono ${textMuted}`}>Workspace</span>
            <span className={`text-xs ${textMuted}`}>/</span>
            <span className="text-xs font-bold font-mono text-[#efc200]">
              {activeMenu === 'planner' ? 'Dynamic Route Optimizer' : activeMenu === 'settings' ? 'System Configurations' : 'Live Dashboard Monitor'}
            </span>
          </div>
        </header>

        <div className={`flex-1 mt-16 p-6 overflow-y-auto w-full max-w-[1600px] mx-auto pb-12 ${bgMain}`}>
          
          {/* ========================================= */}
          {/* VIEW 1: ROUTE PLANNER (Interactive Map)   */}
          {/* ========================================= */}
          {activeMenu === 'planner' && (
            <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 w-full">
              <div className="xl:col-span-4 flex flex-col gap-6 order-2 xl:order-1">
                <div className={`border p-5 rounded-2xl space-y-4 shadow-xl ${panelBg} ${panelBorder}`}>
                  <div className={`flex items-center gap-2 border-b pb-2.5 ${panelBorder}`}>
                    <span className="text-[#efc200] material-symbols-outlined text-md">route</span>
                    <h2 className={`text-xs font-bold uppercase tracking-wider font-mono ${textHighlight}`}>Parameter Configuration</h2>
                  </div>

                  {/* UPDATED: Z-Index Fix Block */}
                  <div className="space-y-4 relative z-50">
                    
                    {/* SOURCE INPUT - Layer 60 */}
                    <div className="relative z-[60]">
                      <label className="text-[10px] font-bold font-mono text-[#798098] uppercase tracking-widest block mb-1">Source Location</label>
                      <input 
                        type="text" 
                        value={sourceText} 
                        onChange={(e) => handleSourceSearch(e.target.value)} 
                        className={`w-full border rounded-xl py-2.5 px-4 text-xs font-mono text-[#efc200] outline-none transition-all focus:border-[#efc200] ${bgMain} ${panelBorder}`} 
                      />
                      {sourceSuggestions.length > 0 && (
                        <div className={`absolute left-0 right-0 top-full mt-1 border rounded-xl max-h-48 overflow-y-auto z-[100] shadow-[0_10px_40px_rgba(0,0,0,0.8)] ${panelBg} ${panelBorder}`}>
                          {sourceSuggestions.map((s, idx) => (
                            <div 
                              key={`source_${s.id}_${idx}`} 
                              onClick={() => { setSelectedSource({ name: s.name, lat: s.lat, lng: s.lng }); setSourceText(s.name); setSourceSuggestions([]); }} 
                              className={`p-3 text-xs font-mono cursor-pointer truncate border-b border-white/5 last:border-0 transition-colors ${textHighlight} ${navHover}`}
                            >
                              📍 {s.name}
                            </div>
                          ))}
                        </div>
                      )}
                    </div>

                    {/* DESTINATION INPUT - Layer 50 */}
                    <div className="relative z-[50]">
                      <label className="text-[10px] font-bold font-mono text-[#798098] uppercase tracking-widest block mb-1">Destination Location</label>
                      <input 
                        type="text" 
                        value={destText} 
                        onChange={(e) => handleDestSearch(e.target.value)} 
                        className={`w-full border rounded-xl py-2.5 px-4 text-xs font-mono outline-none transition-all focus:border-[#efc200] ${bgMain} ${panelBorder} ${textHighlight}`} 
                      />
                      {destSuggestions.length > 0 && (
                        <div className={`absolute left-0 right-0 top-full mt-1 border rounded-xl max-h-48 overflow-y-auto z-[100] shadow-[0_10px_40px_rgba(0,0,0,0.8)] ${panelBg} ${panelBorder}`}>
                          {destSuggestions.map((s, idx) => (
                            <div 
                              key={`dest_${s.id}_${idx}`} 
                              onClick={() => { setSelectedDest({ name: s.name, lat: s.lat, lng: s.lng }); setDestText(s.name); setDestSuggestions([]); }} 
                              className={`p-3 text-xs font-mono cursor-pointer truncate border-b border-white/5 last:border-0 transition-colors ${textHighlight} ${navHover}`}
                            >
                              📍 {s.name}
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                  {/* END UPDATED Z-INDEX BLOCK */}

                  <div>
                    <label className="text-[10px] font-bold font-mono text-[#798098] uppercase tracking-widest block mb-1.5">Suspension Stiffness Profile</label>
                    <div className="grid grid-cols-2 gap-2">
                      {[{ id: 'sedan', name: 'Sedan' }, { id: 'suv', name: 'SUV/Jeep' }, { id: 'ambulance', name: 'Ambulance' }, { id: 'comfort', name: 'Comfort' }].map((p) => (
                        <div key={p.id} onClick={() => setActiveProfile(p.id as any)} className={`p-2 rounded-xl cursor-pointer font-mono text-xs border ${activeProfile === p.id ? (theme === 'dark' ? 'bg-[#26364a] border-b-2 border-[#efc200]' : 'bg-slate-100 border-b-2 border-[#efc200]') : `${bgMain} ${panelBorder}`}`}>
                          <p className={`font-bold text-center ${textHighlight}`}>{p.name}</p>
                        </div>
                      ))}
                    </div>
                  </div>

                  <button onClick={handleCalculateRoutes} className="w-full bg-[#efc200] hover:bg-[#d4ac00] text-[#231b00] font-bold font-mono text-xs uppercase tracking-widest py-3 px-4 rounded-xl shadow-md transition-colors">
                    CALCULATE SAFE ROUTES
                  </button>
                </div>

                <div className="space-y-3">
                  <h3 className="text-[10px] font-bold uppercase tracking-widest font-mono text-[#798098]">Ranked Route Recommendations</h3>
                  {loading && <p className="text-center py-6 text-xs font-mono text-[#798098] animate-pulse">Running live tracking data processing graphs...</p>}
                  
                  {!loading && routes.map((r, index) => (
                    <div key={`${r.route_id}_${index}_${Math.random()}`} className={`p-4 border rounded-2xl space-y-3 shadow-xl ${panelBg} ${panelBorder}`}>
                      <div className="flex justify-between items-center">
                        <h4 className={`font-bold text-xs font-mono ${textHighlight}`}>{r.name}</h4>
                        <span className="text-[10px] font-mono text-emerald-500 font-bold">Comfort: {r.metrics.comfort_score}/10</span>
                      </div>
                      <p className={`text-[11px] font-sans leading-relaxed ${textMuted}`}>{r.description}</p>
                      
                      <div className={`grid grid-cols-3 pt-2 text-center font-mono text-[10px] border-t ${panelBorder}`}>
                        <div className={textHighlight}><span className="text-[8px] text-[#798098] block">DIST</span>{r.metrics.distance_km} km</div>
                        <div className={textHighlight}><span className="text-[8px] text-[#798098] block">TIME</span>{r.metrics.duration_min} min</div>
                        <div className={textHighlight}><span className="text-[8px] text-red-500 block">HAZARDS</span>{r.hazards_encountered}</div>
                      </div>

                      <button 
                        onClick={() => triggerMapRoutePlotting(r)}
                        className={`w-full font-bold font-mono text-[10px] uppercase py-2.5 rounded-xl transition-all ${activeRouteId === r.route_id ? 'bg-[#0566d9] text-white font-black' : `border ${bgMain} ${panelBorder} text-[#efc200]`}`}
                      >
                        {activeRouteId === r.route_id ? "🎯 TELEMETRY TRACKING ENGAGED" : "📐 PLOT PATH ON REAL MAP"}
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              <div className="xl:col-span-8 flex flex-col gap-6 order-1 xl:order-2">
                <div className={`border rounded-2xl p-5 flex flex-col h-[650px] shadow-2xl relative overflow-hidden ${panelBg} ${panelBorder}`}>
                  <div className={`flex justify-between items-center border-b pb-3 mb-4 shrink-0 ${panelBorder}`}>
                    <div className="space-y-0.5">
                      <p className="text-[10px] uppercase font-bold tracking-widest text-[#798098] font-mono">Live Spatial Map Matrix</p>
                      <h3 className={`text-xs font-bold font-mono ${textHighlight}`}>Bengaluru Digital Twin Structural Grid</h3>
                    </div>
                    <span className={`w-2.5 h-2.5 rounded-full ${activeRouteId ? 'bg-emerald-500 animate-pulse' : 'bg-[#efc200]'}`}></span>
                  </div>

                  <div ref={mapContainerRef} className={`flex-1 border rounded-xl relative overflow-hidden z-10 ${theme === 'dark' ? 'bg-[#000f21] border-slate-900' : 'bg-slate-200 border-slate-300'}`} />

                  <div className={`mt-3.5 grid grid-cols-3 gap-2 font-mono text-[10px] border-t pt-2.5 shrink-0 ${textMuted} ${panelBorder}`}>
                    <div className="flex items-center gap-2"><span className="w-3 h-0.5 bg-[#10b981] block rounded"></span> Smooth AI Path Detour</div>
                    <div className="flex items-center gap-2"><span className="w-3 h-0.5 bg-[#efc200] border-dashed border-t block"></span> Direct Structural Vector</div>
                    <div className="flex items-center gap-2"><span className="w-2 h-2 bg-red-500 rounded-full block animate-pulse"></span> Active Pothole Dense Zones</div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* ========================================= */}
          {/* VIEW 2: DASHBOARD MONITOR (Live AI Feed)  */}
          {/* ========================================= */}
          {activeMenu === 'hud' && (
            <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 h-[700px] w-full">
              
              <div className={`xl:col-span-8 border p-5 rounded-2xl shadow-xl flex flex-col ${panelBg} ${panelBorder}`}>
                <div className={`flex justify-between items-center border-b pb-3 mb-4 ${panelBorder}`}>
                  <div>
                    <h2 className={`text-xs font-bold uppercase tracking-wider font-mono ${textHighlight}`}>Live AI Inference Stream</h2>
                    <p className="text-[10px] text-emerald-500 font-mono mt-1">Timeline Sync Pipeline • Zero Delay Engine</p>
                  </div>
                  
                  <div className="flex items-center gap-2">
                    <button 
                      onClick={togglePlay}
                      className={`${simState === 'playing' ? 'bg-[#efc200] hover:bg-[#d4ac00] text-[#1c1d00] shadow-[0_0_10px_rgba(239,194,0,0.3)]' : 'bg-[#10b981] hover:bg-[#059669] text-white'} text-[10px] font-bold font-mono px-4 py-2 rounded-lg flex items-center gap-1.5 transition-all`}
                    >
                      <span className="material-symbols-outlined text-sm">{simState === 'playing' ? 'pause' : 'play_arrow'}</span>
                      {simState === 'playing' ? 'PAUSE TELEMETRY' : (simState === 'paused' ? 'RESUME' : 'ENGAGE SIMULATION')}
                    </button>

                    {simState !== 'stopped' && (
                      <button 
                        onClick={handleStopSimulation}
                        className="bg-red-500 hover:bg-red-600 text-white text-[10px] font-bold font-mono px-3 py-2 rounded-lg flex items-center gap-1.5 transition-all animate-in fade-in zoom-in-95 duration-200"
                      >
                        <span className="material-symbols-outlined text-sm">stop</span>
                        HALT ENGINE
                      </button>
                    )}
                    
                    <div className="flex items-center gap-2 ml-2">
                      <span className="text-[10px] font-mono text-slate-400">REC</span>
                      <span className={`w-2.5 h-2.5 rounded-full ${simState === 'playing' ? 'bg-red-500 animate-pulse' : 'bg-slate-400'}`}></span>
                    </div>
                  </div>
                </div>
                
                <div className="flex-1 bg-black rounded-xl border border-slate-800 relative flex flex-col group overflow-hidden">
                  <div className="flex-1 relative flex items-center justify-center cursor-pointer" onClick={togglePlay}>
                    {/* The video file created dynamically by your python script */}
                    <video 
                      ref={videoRef}
                      src="/processed_video.mp4" 
                      muted 
                      onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
                      onLoadedMetadata={(e) => setDuration(e.currentTarget.duration)}
                      onEnded={handleStopSimulation}
                      className="w-full h-full object-contain"
                    />
                    
                    <div className="absolute top-4 left-4 text-emerald-400 font-mono text-xs drop-shadow-md">CAM_01_BLR_NORTH</div>
                    <div className="absolute top-4 right-4 text-emerald-400 font-mono text-[10px] drop-shadow-md">STATUS: {simState.toUpperCase()}</div>
                    <div className="absolute inset-0 pointer-events-none border-[1px] border-white/5 m-4"></div>
                    
                    <div className={`absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 pointer-events-none w-12 h-12 border border-emerald-500/30 rounded-full flex items-center justify-center transition-transform duration-[3000ms] ${simState === 'playing' ? 'rotate-180 animate-spin' : ''}`}>
                      <div className="w-1 h-1 bg-emerald-500/50 rounded-full"></div>
                    </div>

                    {simState === 'stopped' && (
                      <div className="absolute inset-0 bg-black/75 flex items-center justify-center backdrop-blur-sm">
                        <p className="text-white font-mono text-xs tracking-widest uppercase">SYSTEM STANDBY - AWAITING ACTIVATION</p>
                      </div>
                    )}
                  </div>

                  <div className="h-12 bg-black/90 backdrop-blur-md border-t border-slate-800 flex items-center px-4 gap-4 opacity-0 group-hover:opacity-100 transition-opacity duration-300">
                    <button onClick={togglePlay} className="text-slate-300 hover:text-white transition-colors">
                      <span className="material-symbols-outlined">{simState === 'playing' ? 'pause_circle' : 'play_circle'}</span>
                    </button>
                    <div className="text-[10px] font-mono text-slate-400 w-16 text-center shrink-0">
                      {formatTime(currentTime)} / {formatTime(duration)}
                    </div>
                    <input 
                      type="range" 
                      min="0" 
                      max={duration || 100} 
                      value={currentTime} 
                      onChange={handleSeek}
                      className="flex-1 h-1.5 bg-slate-700 rounded-full appearance-none cursor-pointer accent-[#efc200] hover:accent-emerald-400 transition-all"
                    />
                    <button onClick={handleStopSimulation} className="text-slate-500 hover:text-red-400 transition-colors ml-2">
                      <span className="material-symbols-outlined text-sm">stop_circle</span>
                    </button>
                  </div>
                </div>
              </div>

              <div className="xl:col-span-4 flex flex-col gap-4">
                <div className={`border p-5 rounded-2xl shadow-xl flex-1 flex flex-col overflow-hidden ${panelBg} ${panelBorder}`}>
                  <h2 className={`text-xs font-bold uppercase tracking-wider font-mono border-b pb-3 ${textHighlight} ${panelBorder}`}>Database Telemetry Pipeline</h2>
                  
                  <div className="mt-4 flex-1 overflow-y-auto space-y-3 pr-2 custom-scrollbar">
                    {liveLogs.length === 0 && (
                      <div className="h-full flex flex-col items-center justify-center opacity-50 space-y-2">
                        <span className="material-symbols-outlined text-3xl text-slate-500">database</span>
                        <p className="text-[10px] font-mono text-slate-400 text-center">Awaiting incoming telemetry streams...</p>
                      </div>
                    )}

                    {liveLogs.map((log, index) => (
                      <div key={`${log.id}_${index}`} className={`p-3 border rounded-xl border-l-4 border-l-red-500 animate-in fade-in slide-in-from-top-2 duration-300 ${bgMain} ${panelBorder}`}>
                        <div className="flex justify-between items-start mb-1">
                          <span className="text-[9px] font-bold text-red-500 font-mono">⚠️ ROAD HAZARD LOGGED</span>
                          <span className={`text-[9px] font-mono ${textMuted}`}>Timestamp: {formatTime(parseInt(log.time) || 0)}</span>
                        </div>
                        <p className={`text-xs font-bold font-mono ${textHighlight}`}>Pothole Cluster Encountered</p>
                        <div className={`flex justify-between mt-2 text-[10px] font-mono ${textMuted}`}>
                          <span>Confidence: {log.confidence}%</span>
                          <span>Lat: {log.lat}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="bg-[#0566d9] text-white p-5 rounded-2xl shadow-xl">
                  <h3 className="font-bold font-mono text-xs mb-1">Local Node Active</h3>
                  <p className="text-[10px] font-sans opacity-90">Vision engine telemetry coordinates are automatically sync-piping live pavement anomalies to the central relational database node.</p>
                </div>
              </div>

            </div>
          )}

          {/* ========================================= */}
          {/* VIEW 3: SYSTEM SETTINGS (Theme Switcher)  */}
          {/* ========================================= */}
          {activeMenu === 'settings' && (
            <div className={`border p-8 rounded-2xl shadow-xl max-w-2xl ${panelBg} ${panelBorder}`}>
              <div className={`border-b pb-4 mb-6 ${panelBorder}`}>
                <h2 className={`text-sm font-bold uppercase tracking-wider font-mono ${textHighlight}`}>Dashboard Preferences</h2>
                <p className={`text-xs mt-1 ${textMuted}`}>Customize your telemetry environment layout and visibility.</p>
              </div>

              <div className="flex items-center justify-between py-4">
                <div>
                  <h3 className={`text-xs font-bold font-mono ${textHighlight}`}>User Interface Theme</h3>
                  <p className={`text-[10px] mt-1 max-w-xs ${textMuted}`}>Toggle between high-contrast dark mode for command centers and light mode for well-lit environments.</p>
                </div>
                
                <div className={`flex items-center gap-1 p-1 rounded-xl border ${bgMain} ${panelBorder}`}>
                  <button 
                    onClick={() => setTheme('light')}
                    className={`flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-bold font-mono transition-all ${theme === 'light' ? 'bg-white shadow-md text-slate-800' : 'text-slate-500 hover:text-slate-700'}`}
                  >
                    <span className="material-symbols-outlined text-sm">light_mode</span>
                    Light
                  </button>
                  <button 
                    onClick={() => setTheme('dark')}
                    className={`flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-bold font-mono transition-all ${theme === 'dark' ? 'bg-[#26364a] shadow-md text-white' : 'text-slate-400 hover:text-slate-200'}`}
                  >
                    <span className="material-symbols-outlined text-sm">dark_mode</span>
                    Dark
                  </button>
                </div>
              </div>
            </div>
          )}

        </div>
      </main>

      <style dangerouslySetInnerHTML={{__html: `
        input[type=range]::-webkit-slider-thumb {
          -webkit-appearance: none;
          height: 12px;
          width: 12px;
          border-radius: 50%;
          background: #efc200;
          cursor: pointer;
          margin-top: -5px;
        }
        input[type=range]::-webkit-slider-runnable-track {
          width: 100%;
          height: 3px;
          cursor: pointer;
          background: #334155;
          border-radius: 2px;
        }
      `}} />
    </div>
  );
}