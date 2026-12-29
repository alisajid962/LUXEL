import os
from dotenv import load_dotenv

load_dotenv()

DATABASE_URL = os.getenv("DATABASE_URL", "")
REDIS_URL = os.getenv("REDIS_URL", "")
ML_SERVICE_PORT = int(os.getenv("ML_SERVICE_PORT", 8000))
ENVIRONMENT = os.getenv("NODE_ENV", "development")
