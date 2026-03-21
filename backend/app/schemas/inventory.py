from pydantic import BaseModel
from app.schemas.sausage import Sausage


NEAR_EXPIRY_DAYS = 3
DISCOUNT_PCT = 30


class StockLevel(BaseModel):
    sausage: Sausage
    weight_grams: float
    near_expiry_grams: float = 0.0
    expired_grams: float = 0.0
