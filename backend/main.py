import os
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import text
from backend.database import engine, Base
from backend.routes.trips import router as trips_router
from backend.routes.auth import router as auth_router
from backend.routes.favourites import router as favourites_router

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

app.include_router(auth_router)
app.include_router(trips_router)
app.include_router(favourites_router)


@app.get("/api/health")
def health_check():
    return {"status": "ok", "service": "wanderlust-api"}


if __name__ == "__main__":
    import uvicorn
    port = int(os.environ.get("PYTHON_PORT", "8000"))
    uvicorn.run(app, host="0.0.0.0", port=port)
