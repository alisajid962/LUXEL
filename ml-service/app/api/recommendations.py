from fastapi import APIRouter, Query, HTTPException
from pydantic import BaseModel
from typing import Optional, List
import random

router = APIRouter()


class RecommendationItem(BaseModel):
    product_id: str
    title: str
    score: float
    strategy: str


# ─── User-based Recommendations ──────────────────────────────────────────────
@router.get("/user/{user_id}")
async def get_user_recommendations(
    user_id: str,
    limit: int = Query(default=8, ge=1, le=50),
    strategy: Optional[str] = Query(default="hybrid"),
):
    """
    Returns personalized product recommendations for a user.
    Strategy: hybrid (collaborative + content-based), collaborative, content_based, trending
    
    When DATABASE_URL is configured, this pulls from user_behavior_events and order_items
    to compute real recommendations. Currently returns mock data for dev/demo.
    """
    try:
        # In production: load trained model, fetch user interaction matrix, predict
        # from app.services.recommendation_engine import get_recommendations
        # recs = await get_recommendations(user_id=user_id, limit=limit, strategy=strategy)

        mock_recommendations = [
            {
                "product_id": f"prod_{i}",
                "title": f"Recommended Product {i}",
                "score": round(random.uniform(0.6, 0.99), 3),
                "strategy": strategy or "hybrid",
                "reason": ["Based on your browsing history", "Popular in your area", "Trending now"][i % 3],
            }
            for i in range(1, limit + 1)
        ]

        return {
            "user_id": user_id,
            "strategy": strategy,
            "recommendations": mock_recommendations,
            "total": len(mock_recommendations),
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


# ─── Similar Products ─────────────────────────────────────────────────────────
@router.get("/similar/{product_id}")
async def get_similar_products(
    product_id: str,
    limit: int = Query(default=6, ge=1, le=20),
):
    """
    Returns products similar to the given product using content-based filtering.
    Uses product embeddings (title + description + category) from trained sentence-transformer.
    """
    try:
        # In production:
        # from app.services.recommendation_engine import get_similar
        # similar = await get_similar(product_id=product_id, limit=limit)

        mock_similar = [
            {
                "product_id": f"similar_{i}",
                "title": f"Similar Product {i}",
                "score": round(random.uniform(0.7, 0.98), 3),
                "category": "footwear",
                "price": round(random.uniform(1000, 8000), 2),
            }
            for i in range(1, limit + 1)
        ]

        return {
            "product_id": product_id,
            "similar_products": mock_similar,
            "total": len(mock_similar),
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


# ─── Trending Products ────────────────────────────────────────────────────────
@router.get("/trending")
async def get_trending_products(
    limit: int = Query(default=10, ge=1, le=50),
    category: Optional[str] = None,
    days: int = Query(default=7, ge=1, le=90),
):
    """
    Returns trending products based on aggregated user_behavior_events over the past N days.
    """
    try:
        mock_trending = [
            {
                "product_id": f"trend_{i}",
                "title": f"Trending Product {i}",
                "view_count": random.randint(50, 500),
                "add_to_cart_count": random.randint(10, 100),
                "purchase_count": random.randint(5, 50),
                "trending_score": round(random.uniform(0.5, 1.0), 3),
                "category": category or "all",
            }
            for i in range(1, limit + 1)
        ]

        return {
            "trending_products": mock_trending,
            "period_days": days,
            "category": category,
            "total": len(mock_trending),
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))
