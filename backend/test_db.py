import sqlite3
import os

db_path = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'roadpulse_live.db')
conn = sqlite3.connect(db_path)
cursor = conn.cursor()

# Manually insert a dummy log
cursor.execute("INSERT INTO road_detections (hazard_type, confidence, timestamp, latitude, longitude) VALUES (?, ?, ?, ?, ?)", 
               ("TEST_POTHOLE", 0.99, "2026-05-29 02:00:00", 13.1610, 77.6083))
conn.commit()
conn.close()
print("✅ Manual log inserted successfully.")