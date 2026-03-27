from sqlalchemy import Column, Integer, String, Float
from app.db.database import Base


class Sausage(Base):
    __tablename__ = "sausages"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(100), nullable=False)
    description = Column(String(255))
    sales_price = Column(Float, nullable=False)
    ordering_price = Column(Float, nullable=False, default=0.0)
    category = Column(String(100), nullable=True)
    image_url = Column(String(255), nullable=True)
    ean = Column(String(50), nullable=True)
