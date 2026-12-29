from fastapi import APIRouter, HTTPException
from pydantic import BaseModel
from typing import Optional, List
import random

router = APIRouter()


class SearchRequest(BaseModel):
    query: str
    limit: Optional[int] = 10
    category: Optional[str] = None
    min_price: Optional[float] = None
    max_price: Optional[float] = None


# ─── Semantic Search ──────────────────────────────────────────────────────────
@router.post("/semantic")
async def semantic_search(request: SearchRequest):
    """
    Semantic search using sentence-transformer embeddings.
    Converts natural language query to vector and finds nearest product embeddings.
    
    In production:
    - Load model: SentenceTransformer('all-MiniLM-L6-v2')
    - Encode query: query_embedding = model.encode(request.query)
    - Search via pgvector or pre-computed cosine similarity
    """
    try:
        if not request.query.strip():
            raise HTTPException(status_code=400, detail="Query cannot be empty")

        # Mock results for demo
        mock_results = [
            {
                "product_id": f"search_{i}",
                "title": f"Result for '{request.query}' #{i}",
                "description": f"A great product matching your search for '{request.query}'",
                "price": round(random.uniform(500, 10000), 2),
                "brand": ["Nike", "Adidas", "Puma", "New Balance"][i % 4],
                "category": "footwear",
                "relevance_score": round(random.uniform(0.65, 0.99), 3),
                "image_url": None,
            }
            for i in range(1, min(request.limit, 10) + 1)
        ]

        return {
            "query": request.query,
            "results": mock_results,
            "total": len(mock_results),
            "search_type": "semantic",
        }
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


# ─── Autocomplete / Search Suggestions ───────────────────────────────────────
@router.get("/suggestions")
async def get_suggestions(q: str, limit: int = 5):
    """
    Returns search term suggestions based on popular queries and product titles.
    """
    try:
        if not q or len(q) < 2:
            return {"suggestions": []}

        # Mock suggestions
        keywords = ["sneakers", "running shoes", "leather boots", "casual shirts",
                    "jeans", "hoodies", "formal shoes", "sports wear", "sandals", "loafers"]
        suggestions = [kw for kw in keywords if q.lower() in kw][:limit]

        return {
            "query": q,
            "suggestions": suggestions,
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))
