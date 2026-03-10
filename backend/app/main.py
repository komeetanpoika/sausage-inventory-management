from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from app.routers import sausages, inventory, pieces
from app.db.database import engine
from app import models

models.Base.metadata.create_all(bind=engine)

app = FastAPI(title="Sausage Inventory Management")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(sausages.router, prefix="/sausages", tags=["sausages"])
app.include_router(inventory.router, prefix="/inventory", tags=["inventory"])
app.include_router(pieces.router, prefix="/pieces", tags=["pieces"])
