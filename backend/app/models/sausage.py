from sqlalchemy import Column, Integer, String, Float
from app.db.database import Base


class Sausage(Base):
    __tablename__ = "sausages"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(100), nullable=False)
    description = Column(String(255))
    unit = Column(String(20), default="kg")
    price_per_unit = Column(Float, nullable=False)
    category = Column(String(100), nullable=True)
