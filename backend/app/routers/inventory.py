from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from sqlalchemy import func
from typing import List
from app.db.database import get_db
from app.models.inventory import InventoryEntry as InventoryModel
from app.models.sausage import Sausage as SausageModel
from app.schemas.inventory import InventoryEntry, InventoryEntryCreate, StockLevel

router = APIRouter()


@router.get("/", response_model=List[InventoryEntry])
def list_entries(db: Session = Depends(get_db)):
    return db.query(InventoryModel).order_by(InventoryModel.created_at.desc()).all()


@router.post("/", response_model=InventoryEntry, status_code=201)
def add_entry(entry: InventoryEntryCreate, db: Session = Depends(get_db)):
    sausage = db.query(SausageModel).filter(SausageModel.id == entry.sausage_id).first()
    if not sausage:
        raise HTTPException(status_code=404, detail="Sausage not found")
    db_entry = InventoryModel(**entry.model_dump())
    db.add(db_entry)
    db.commit()
    db.refresh(db_entry)
    return db_entry


@router.get("/stock", response_model=List[StockLevel])
def get_stock_levels(db: Session = Depends(get_db)):
    sausages = db.query(SausageModel).all()
    stock = []
    for sausage in sausages:
        total = db.query(
            func.sum(
                func.IF(InventoryModel.change_type == "restock", InventoryModel.quantity, -InventoryModel.quantity)
            )
        ).filter(InventoryModel.sausage_id == sausage.id).scalar() or 0.0
        stock.append(StockLevel(sausage=sausage, quantity=total))
    return stock
