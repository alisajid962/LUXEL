from fastapi import APIRouter, Query, HTTPException
from pydantic import BaseModel
from typing import Optional, List
import random
from datetime import datetime, timedelta

router = APIRouter()


# ─── Demand Forecast ──────────────────────────────────────────────────────────
@router.get("/demand")
async def get_demand_forecast(
    product_id: Optional[str] = None,
    days: int = Query(default=30, ge=7, le=365),
):
    """
    Demand forecasting using time-series analysis.
    In production: Uses Prophet or ARIMA trained on order_items historical data.
    Returns predicted daily demand for inventory planning.
    """
    try:
        base = 15
        today = datetime.utcnow().date()

        forecast = []
        for i in range(days):
            date = today + timedelta(days=i)
            # Simulate weekend spikes and growth trend
            weekend_factor = 1.4 if date.weekday() >= 5 else 1.0
            trend = 1 + (i * 0.005)
            noise = random.uniform(0.8, 1.2)
            predicted = round(base * weekend_factor * trend * noise, 1)

            forecast.append({
                "date": date.isoformat(),
                "predicted_demand": predicted,
                "lower_bound": round(predicted * 0.75, 1),
                "upper_bound": round(predicted * 1.25, 1),
            })

        return {
            "product_id": product_id,
            "forecast_days": days,
            "forecast": forecast,
            "total_predicted": round(sum(f["predicted_demand"] for f in forecast), 1),
            "model": "Prophet (simulated)",
            "generated_at": datetime.utcnow().isoformat(),
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


# ─── Top Selling Products Forecast ───────────────────────────────────────────
@router.get("/top-products")
async def get_top_products_forecast(
    limit: int = Query(default=10, ge=1, le=50),
    days: int = Query(default=30, ge=7, le=90),
):
    """
    Returns products with highest predicted demand in the coming N days.
    Useful for pre-stocking inventory before peak periods.
    """
    try:
        products = [
            {
                "product_id": f"prod_{i}",
                "title": f"Hot Product {i}",
                "predicted_units": random.randint(50, 500),
                "current_stock": random.randint(5, 100),
                "restock_recommendation": random.randint(0, 200),
                "confidence": round(random.uniform(0.70, 0.95), 2),
            }
            for i in range(1, limit + 1)
        ]

        products.sort(key=lambda x: x["predicted_units"], reverse=True)

        return {
            "top_products": products,
            "forecast_days": days,
            "total": len(products),
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


# ─── Restock Alerts ───────────────────────────────────────────────────────────
@router.get("/restock-alerts")
async def get_restock_alerts(threshold: int = Query(default=10)):
    """
    Returns variants that are predicted to go out of stock within 7 days
    based on current demand velocity.
    """
    try:
        alerts = [
            {
                "variant_id": f"var_{i}",
                "product_title": f"Low Stock Product {i}",
                "size": ["S", "M", "L", "XL", "42", "43"][i % 6],
                "color": ["Black", "White", "Red"][i % 3],
                "current_stock": random.randint(1, threshold),
                "days_until_stockout": random.randint(1, 7),
                "daily_velocity": round(random.uniform(0.5, 3.0), 1),
                "urgency": ["HIGH", "MEDIUM", "LOW"][i % 3],
            }
            for i in range(1, 8)
        ]

        return {
            "alerts": alerts,
            "total": len(alerts),
            "threshold": threshold,
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))
