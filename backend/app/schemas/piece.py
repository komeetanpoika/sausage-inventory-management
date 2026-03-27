from pydantic import BaseModel
from typing import Optional
from datetime import date, datetime
from app.schemas.sausage import Sausage


class PieceCreate(BaseModel):
    sausage_id: int
    production_date: date
    expiration_date: date
    delivery_date: Optional[date] = None
    weight_grams: float = 1000.0
    quantity: int = 1


class PieceSell(BaseModel):
    sausage_id: int
    weight_grams: float


class Piece(BaseModel):
    id: int
    sausage_id: int
    production_date: date
    expiration_date: date
    delivery_date: Optional[date] = None
    weight_grams: float
    status: str
    created_at: datetime
    sold_at: Optional[datetime] = None
    sausage: Sausage

    class Config:
        from_attributes = True
