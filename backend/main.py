import os
import logging
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import text
from backend.database import engine, Base
from backend.routes.trips import router as trips_router
from backend.routes.auth import router as auth_router
from backend.routes.favourites import router as favourites_router

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

logger.info("=== Wanderlust Backend Starting ===")
logger.info(f"AI_KEY present: {bool(os.environ.get('AI_INTEGRATIONS_OPENAI_API_KEY'))}")
logger.info(f"AI_URL present: {bool(os.environ.get('AI_INTEGRATIONS_OPENAI_BASE_URL'))}")
logger.info(f"DATABASE_URL present: {bool(os.environ.get('DATABASE_URL'))}")

Base.metadata.create_all(bind=engine)

def run_migrations():
    migrations = [
        ("trips", "origin_city", "ALTER TABLE trips ADD COLUMN origin_city VARCHAR(255)"),
        ("trips", "shared", "ALTER TABLE trips ADD COLUMN shared BOOLEAN DEFAULT FALSE"),
        ("trips", "destination_summary", "ALTER TABLE trips ADD COLUMN destination_summary TEXT"),
    ]
    with engine.connect() as conn:
        for table, column, sql in migrations:
            result = conn.execute(text(
                "SELECT 1 FROM information_schema.columns WHERE table_name=:table AND column_name=:col"
            ), {"table": table, "col": column})
            if not result.fetchone():
                conn.execute(text(sql))
        conn.commit()

run_migrations()

app = FastAPI(title="Wanderlust Travel Planner API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.get("/api/health")
def health_check():
    def _safe(val: str | None) -> str:
        if not val:
            return "MISSING"
        if val == "_DUMMY_API_KEY_":
            return "DUMMY"
        return f"SET({len(val)} chars)"

    return {
        "status": "ok",
        "OPENAI_API_KEY": _safe(os.environ.get("OPENAI_API_KEY")),
        "WANDERLUST_OPENAI_KEY": _safe(os.environ.get("WANDERLUST_OPENAI_KEY")),
        "AI_INTEGRATIONS_KEY": _safe(os.environ.get("AI_INTEGRATIONS_OPENAI_API_KEY")),
        "AI_INTEGRATIONS_URL": _safe(os.environ.get("AI_INTEGRATIONS_OPENAI_BASE_URL")),
    }

app.include_router(auth_router)
app.include_router(trips_router)
app.include_router(favourites_router)




if __name__ == "__main__":
    import uvicorn
    port = int(os.environ.get("PYTHON_PORT", "8000"))
    uvicorn.run(app, host="0.0.0.0", port=port)
