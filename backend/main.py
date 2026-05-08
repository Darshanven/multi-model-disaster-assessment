from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
import requests
import random

app = FastAPI()

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.get("/api/ablation")
def get_ablation():

    nasa_url = "https://eonet.gsfc.nasa.gov/api/v3/events"

    try:
        nasa_data = requests.get(nasa_url).json()
    except:
        nasa_data = {}

    zones = []

    for i in range(20):

        satellite_score = round(random.uniform(0.3, 0.9), 2)
        social_score = round(random.uniform(0.2, 0.8), 2)

        combined = round(
            (satellite_score * 0.6) +
            (social_score * 0.4),
            2
        )

        if combined > 0.75:
            severity = "critical"
        elif combined > 0.55:
            severity = "high"
        elif combined > 0.35:
            severity = "moderate"
        else:
            severity = "low"

        zones.append({
            "zoneId": i,
            "lat": round(37.0 + random.random() * 0.2, 3),
            "lon": round(37.2 + random.random() * 0.3, 3),
            "satelliteOnly": satellite_score,
            "socialOnly": social_score,
            "combined": combined,
            "severity": severity,
            "obsCount": random.randint(1, 5),
            "postCount": random.randint(0, 5),
        })

    return {
        "zones": zones,
        "summary": {
            "totalZones": len(zones),
            "zonesWithBothModalities": 15,
            "meanScores": {
                "satellite": 0.37,
                "social": 0.26,
                "combined": 0.33
            },
            "severityDistribution": {
                "satelliteOnly": {
                    "critical": 5,
                    "high": 10,
                    "moderate": 20,
                    "low": 40,
                    "none": 25
                },
                "socialOnly": {
                    "critical": 3,
                    "high": 8,
                    "moderate": 18,
                    "low": 45,
                    "none": 26
                },
                "combined": {
                    "critical": 7,
                    "high": 14,
                    "moderate": 25,
                    "low": 38,
                    "none": 16
                }
            }
        },
        "nasa_events": nasa_data
    }
@app.get("/api/ablation")
async def ablation():

    return {
        "summary": {
            "totalZones": 100,
            "severityDistribution": {
                "combined": {
                    "critical": 15,
                    "high": 25,
                    "moderate": 40,
                    "low": 20
                }
            }
        }
    }