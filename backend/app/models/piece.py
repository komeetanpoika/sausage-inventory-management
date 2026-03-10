from sqlalchemy import Column, Integer, String, ForeignKey, Date, DateTime
from sqlalchemy.orm import relationship
from sqlalchemy.sql import func
from app.db.database import Base


class SausagePiece(Base):
    __tablename__ = "pieces"

    id = Column(Integer, primary_key=True, index=True)
    sausage_id = Column(Integer, ForeignKey("sausages.id"), nullable=False)
    production_date = Column(Date, nullable=False)
    expiration_date = Column(Date, nullable=False)
    status = Column(String(20), nullable=False, default="in_stock")  # "in_stock" | "sold"
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    sold_at = Column(DateTime(timezone=True), nullable=True)

    sausage = relationship("Sausage")
