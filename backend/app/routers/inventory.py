from datetime import date, timedelta
from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from sqlalchemy import func, case, and_
from typing import List
from app.db.database import get_db
from app.models.piece import SausagePiece as PieceModel
from app.models.sausage import Sausage as SausageModel
from app.schemas.inventory import StockLevel, NEAR_EXPIRY_DAYS

router = APIRouter()


def promote_pending(db: Session):
    db.query(PieceModel).filter(
        PieceModel.status == "pending",
        PieceModel.delivery_date <= date.today(),
    ).update({"status": "in_stock"}, synchronize_session=False)
    db.commit()


@router.get("/stock", response_model=List[StockLevel])
def get_stock_levels(db: Session = Depends(get_db)):
    promote_pending(db)
    today = date.today()
    near_threshold = today + timedelta(days=NEAR_EXPIRY_DAYS)

    results = (
        db.query(
            SausageModel,
            func.coalesce(
                func.sum(case((
                    and_(PieceModel.status == "in_stock", PieceModel.expiration_date >= today),
                    PieceModel.weight_grams,
                ))),
                0.0,
            ).label("weight_grams"),
            func.coalesce(
                func.sum(case((
                    and_(
                        PieceModel.status == "in_stock",
                        PieceModel.expiration_date >= today,
                        PieceModel.expiration_date <= near_threshold,
                    ),
                    PieceModel.weight_grams,
                ))),
                0.0,
            ).label("near_expiry_grams"),
            func.coalesce(
                func.sum(case((
                    and_(PieceModel.status == "in_stock", PieceModel.expiration_date < today),
                    PieceModel.weight_grams,
                ))),
                0.0,
            ).label("expired_grams"),
        )
        .outerjoin(PieceModel, PieceModel.sausage_id == SausageModel.id)
        .group_by(SausageModel.id)
        .all()
    )
    return [
        StockLevel(sausage=s, weight_grams=w, near_expiry_grams=ne, expired_grams=ex)
        for s, w, ne, ex in results
    ]
