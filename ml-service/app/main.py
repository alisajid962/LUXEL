from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from app.api import recommendations, search, forecasting, segmentation

app = FastAPI(
    title="AI E-Commerce ML Service",
    description="Microservice powering Recommendations, Semantic Search, Demand Forecasting, and Customer Segmentation",
    version="1.0.0"
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.get("/health")
def health_check():
    return {"status": "ok", "service": "ml-engine"}

app.include_router(recommendations.router, prefix="/api/ml/recommendations", tags=["Recommendations"])
app.include_router(search.router, prefix="/api/ml/search", tags=["Semantic Search"])
app.include_router(forecasting.router, prefix="/api/ml/forecasting", tags=["Demand Forecasting"])
app.include_router(segmentation.router, prefix="/api/ml/segmentation", tags=["Customer Segmentation"])
