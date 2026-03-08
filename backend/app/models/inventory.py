from sqlalchemy import Column, Integer, Float, ForeignKey, DateTime, String
from sqlalchemy.orm import relationship
from sqlalchemy.sql import func
from app.db.database import Base


class InventoryEntry(Base):
    __tablename__ = "inventory"

    id = Column(Integer, primary_key=True, index=True)
    sausage_id = Column(Integer, ForeignKey("sausages.id"), nullable=False)
    quantity = Column(Float, nullable=False)
    change_type = Column(String(20), nullable=False)  # "restock" or "sale"
    note = Column(String(255))
    created_at = Column(DateTime(timezone=True), server_default=func.now())

    sausage = relationship("Sausage")
