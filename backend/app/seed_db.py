import sqlite3
import datetime

# FIXED: Pointing to the exact same local folder as main.py
conn = sqlite3.connect('roadpulse_live.db')
cursor = conn.cursor()

# Sample pothole and distress datasets simulating the BharatPothole log format
bharat_pothole_mock_data = [
    ("Pothole (Severe)", 4.8, 0.92, 12.9780, 77.6415),  
    ("Pothole (Moderate)", 3.2, 0.88, 12.9745, 77.6320), 
    ("Structural Crack", 2.5, 0.81, 12.9650, 77.6010),   
    ("Deep Rutting", 4.2, 0.95, 12.9350, 77.6210),       
    ("Pothole (Severe)", 4.9, 0.97, 12.9420, 77.6150),  
    ("Asphalt Ravelling", 1.8, 0.76, 12.9810, 77.5890),  
    ("Major Pothole Cluster", 4.7, 0.94, 12.9720, 77.5750), 
    ("Pothole (Moderate)", 3.5, 0.85, 13.0120, 77.6780), 
    ("Severe Road Sink", 5.0, 0.99, 13.0550, 77.7120),   
    ("Pothole (Severe)", 4.6, 0.91, 13.1720, 77.6220),  
    ("Deep Rutting", 3.9, 0.89, 13.1850, 77.6550)        
]

print("🚀 Connecting to roadpulse_live.db...")

# FIXED: Modern timezone-aware datetime to remove the deprecation warning
now = datetime.datetime.now(datetime.timezone.utc).strftime('%Y-%m-%d %H:%M:%S')
inserted_count = 0

for hazard_type, severity, confidence, lat, lng in bharat_pothole_mock_data:
    try:
        cursor.execute('''
            INSERT INTO road_detections (hazard_type, severity, confidence, timestamp, latitude, longitude)
            VALUES (?, ?, ?, ?, ?, ?)
        ''', (hazard_type, severity, confidence, now, lat, lng))
        inserted_count += 1
    except sqlite3.OperationalError:
        print("❌ Error: The table structure doesn't exist yet. Make sure uvicorn is running!")
        conn.close()
        exit()

conn.commit()
conn.close()

print(f"✅ Success! Injected {inserted_count} historical BharatPothole dataset markers into your project live database.")