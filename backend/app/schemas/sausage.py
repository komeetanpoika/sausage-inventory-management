from pydantic import BaseModel
from typing import Optional


class SausageBase(BaseModel):
    name: str
    description: Optional[str] = None
    unit: str = "kg"
    price_per_unit: float
    category: Optional[str] = None


class SausageCreate(SausageBase):
    pass


class SausageUpdate(BaseModel):
    name: Optional[str] = None
    description: Optional[str] = None
    unit: Optional[str] = None
    price_per_unit: Optional[float] = None
    category: Optional[str] = None


class Sausage(SausageBase):
    id: int

    class Config:
        from_attributes = True
