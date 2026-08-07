import cv2
import sqlite3
import os
import sys
import datetime
from ultralytics import YOLO

print("⚡ Initializing Optimized Vision Engine (Inference Stride + Auto-Repair + GPU Acceleration)...")

INPUT_VIDEO_FILE = sys.argv[1] if len(sys.argv) > 1 else "sample_dashcam.mp4"

if not os.path.exists(INPUT_VIDEO_FILE):
    print(f"❌ Error: Cannot find '{INPUT_VIDEO_FILE}'")
    exit()

# 1. PATH CONFIGURATIONS
BASE_DIR = os.path.dirname(os.path.abspath(__file__))
DB_PATH = os.path.join(BASE_DIR, 'roadpulse_live.db')

FRONTEND_PUBLIC_DIR = os.path.abspath(os.path.join(BASE_DIR, '..', 'frontend', 'public'))
os.makedirs(FRONTEND_PUBLIC_DIR, exist_ok=True)
TARGET_WEB_VIDEO_PATH = os.path.join(FRONTEND_PUBLIC_DIR, "processed_video.mp4")

# 2. DATABASE SETUP
conn = sqlite3.connect(DB_PATH)
cursor = conn.cursor()

# AUTOMATED FIX: Destroy the old corrupted table
cursor.execute("DROP TABLE IF EXISTS road_detections")
conn.commit()

# Rebuild table with strict DATETIME format that SQLAlchemy loves
cursor.execute('''
    CREATE TABLE road_detections (
        id INTEGER PRIMARY KEY AUTOINCREMENT, hazard_type TEXT, severity REAL,
        confidence REAL, timestamp DATETIME, latitude REAL, longitude REAL
    )
''')
conn.commit()

# 3. AI MODEL SETUP
try:
    model = YOLO("pothole_model.pt")
    print("🧠 YOLOv8 Engine loaded cleanly!")
except Exception as e:
    print(f"❌ Failed to load model: {e}")
    exit()

# 4. VIDEO PROCESSING SETUP
cap = cv2.VideoCapture(INPUT_VIDEO_FILE)
fps = cap.get(cv2.CAP_PROP_FPS) or 30
width = int(cap.get(cv2.CAP_PROP_FRAME_WIDTH))
height = int(cap.get(cv2.CAP_PROP_FRAME_HEIGHT))
total_frames = int(cap.get(cv2.CAP_PROP_FRAME_COUNT))

fourcc = cv2.VideoWriter_fourcc(*'avc1')
out = cv2.VideoWriter(TARGET_WEB_VIDEO_PATH, fourcc, fps, (width, height))

current_lat = 13.1610
current_lng = 77.6083
logged_count = 0
base_time = datetime.datetime.now().replace(hour=0, minute=0, second=0, microsecond=0)
frame_count = 0

# --- OPTIMIZATION: Process 1 frame, copy the boxes to the next 2 frames ---
FRAME_STRIDE = 3 
last_results = None
# -------------------------------------------------------------------------

print(f"🚀 Processing '{INPUT_VIDEO_FILE}' at {fps/FRAME_STRIDE} inferences/sec...")

# 5. THE PROCESSING LOOP
while cap.isOpened():
    success, frame = cap.read()
    if not success:
        break
    
    frame_count += 1
    video_second = int(frame_count / fps)
    
    # 1. RUN INFERENCE ONLY ON STRIDE FRAMES
    if frame_count % FRAME_STRIDE == 1:
        # ULTIMATE INFERENCE LINE: Added imgsz=640 to downscale input for faster math
        results = model(frame, conf=0.30, verbose=False, imgsz=640) 
        last_results = results[0] # Cache the results
        
        # Extract data for the Database
        for box in last_results.boxes:
            conf = float(box.conf[0])
            if conf > 0.30:
                current_lat += 0.00012
                current_lng += 0.00012
                sim_time = base_time + datetime.timedelta(seconds=video_second)
                
                # Format the datetime perfectly for SQLAlchemy parser
                safe_time_string = sim_time.strftime("%Y-%m-%d %H:%M:%S")
                
                cursor.execute('''
                    INSERT INTO road_detections (hazard_type, severity, confidence, timestamp, latitude, longitude)
                    VALUES (?, ?, ?, ?, ?, ?)
                ''', ("Pothole", 4.0, conf, safe_time_string, current_lat, current_lng))
                logged_count += 1

    # 2. DRAW BOXES ON EVERY FRAME (Using cached data for skipped frames)
    if last_results is not None:
        annotated_frame = last_results.plot(img=frame)
    else:
        annotated_frame = frame

    out.write(annotated_frame)
    
    if frame_count % 30 == 0:
        print(f"⏳ Processed {frame_count}/{total_frames} frames...")

# Cleanup
conn.commit()
conn.close()
cap.release()
out.release()

print(f"✅ DONE! Optimized video saved to {TARGET_WEB_VIDEO_PATH}")
print(f"📊 Total database logs injected: {logged_count}")