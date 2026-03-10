from pydantic import BaseModel
from app.schemas.sausage import Sausage


class StockLevel(BaseModel):
    sausage: Sausage
    quantity: int
