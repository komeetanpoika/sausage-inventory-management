from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from sqlalchemy import func
from typing import List
from app.db.database import get_db
from app.models.piece import SausagePiece as PieceModel
from app.models.sausage import Sausage as SausageModel
from app.schemas.inventory import StockLevel

router = APIRouter()


@router.get("/stock", response_model=List[StockLevel])
def get_stock_levels(db: Session = Depends(get_db)):
    sausages = db.query(SausageModel).all()
    stock = []
    for sausage in sausages:
        count = db.query(func.count(PieceModel.id)).filter(
            PieceModel.sausage_id == sausage.id,
            PieceModel.status == "in_stock"
        ).scalar() or 0
        stock.append(StockLevel(sausage=sausage, quantity=count))
    return stock
