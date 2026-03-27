from pydantic import BaseModel
from typing import Optional


class SausageBase(BaseModel):
    name: str
    description: Optional[str] = None
    sales_price: float
    ordering_price: float
    category: Optional[str] = None
    image_url: Optional[str] = None
    ean: Optional[str] = None


class SausageCreate(SausageBase):
    pass


class SausageUpdate(BaseModel):
    name: Optional[str] = None
    description: Optional[str] = None
    sales_price: Optional[float] = None
    ordering_price: Optional[float] = None
    category: Optional[str] = None


class Sausage(SausageBase):
    id: int

    class Config:
        from_attributes = True
