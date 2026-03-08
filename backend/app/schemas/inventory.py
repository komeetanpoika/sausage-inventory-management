from pydantic import BaseModel
from typing import Optional
from datetime import datetime
from app.schemas.sausage import Sausage


class InventoryEntryBase(BaseModel):
    sausage_id: int
    quantity: float
    change_type: str  # "restock" or "sale"
    note: Optional[str] = None


class InventoryEntryCreate(InventoryEntryBase):
    pass


class InventoryEntry(InventoryEntryBase):
    id: int
    created_at: datetime
    sausage: Sausage

    class Config:
        from_attributes = True


class StockLevel(BaseModel):
    sausage: Sausage
    quantity: float
