import sqlite3
import datetime

# Connect directly to your existing SQLite database file
conn = sqlite3.connect('../roadpulse_live.db')
cursor = conn.cursor()

# Sample pothole and distress datasets simulating the BharatPothole log format
# These coordinates map directly to major roads around Bengaluru
bharat_pothole_mock_data = [
    ("Pothole (Severe)", 4.8, 0.92, 12.9780, 77.6415),  # Near Indiranagar 100ft road
    ("Pothole (Moderate)", 3.2, 0.88, 12.9745, 77.6320), # Near Indiranagar
    ("Structural Crack", 2.5, 0.81, 12.9650, 77.6010),   # Near MG Road
    ("Deep Rutting", 4.2, 0.95, 12.9350, 77.6210),       # Koramangala 80ft road
    ("Pothole (Severe)", 4.9, 0.97, 12.9420, 77.6150),  # Koramangala
    ("Asphalt Ravelling", 1.8, 0.76, 12.9810, 77.5890),  # Near Majestic
    ("Major Pothole Cluster", 4.7, 0.94, 12.9720, 77.5750), # Near Majestic approach
    ("Pothole (Moderate)", 3.5, 0.85, 13.0120, 77.6780), # Path towards Whitefield
    ("Severe Road Sink", 5.0, 0.99, 13.0550, 77.7120),   # Whitefield bypass zone
    ("Pothole (Severe)", 4.6, 0.91, 13.1720, 77.6220),  # Road near MVIT campus entry
    ("Deep Rutting", 3.9, 0.89, 13.1850, 77.6550)        # Road towards Airport line
]

print("🚀 Connecting to roadpulse_live.db...")

# Insert the data into the SQLAlchemy-created table structure
now = datetime.datetime.utcnow().strftime('%Y-%m-%d %H:%M:%S')
inserted_count = 0

for hazard_type, severity, confidence, lat, lng in bharat_pothole_mock_data:
    try:
        cursor.execute('''
            INSERT INTO road_detections (hazard_type, severity, confidence, timestamp, latitude, longitude)
            VALUES (?, ?, ?, ?, ?, ?)
        ''', (hazard_type, severity, confidence, now, lat, lng))
        inserted_count += 1
    except sqlite3.OperationalError:
        print("❌ Error: The table structure doesn't exist yet. Run main.py once first to initialize it.")
        conn.close()
        exit()

conn.commit()
conn.close()

print(print(f"✅ Success! Injected {inserted_count} historical BharatPothole dataset markers into your project live database."))