from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from app.routers import sausages, inventory, pieces, shipping, sales_import
from app.db.database import engine
from app import models
from pathlib import Path

Path("static/images").mkdir(parents=True, exist_ok=True)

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
app.include_router(shipping.router, prefix="/shipping", tags=["shipping"])
app.include_router(sales_import.router, prefix="/sales-import", tags=["sales-import"])
app.mount("/static", StaticFiles(directory="static"), name="static")
