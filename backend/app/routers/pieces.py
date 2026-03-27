from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from typing import List, Optional
from datetime import datetime, timezone, date
from app.db.database import get_db
from app.models.piece import SausagePiece as PieceModel
from app.models.sausage import Sausage as SausageModel
from app.schemas.piece import Piece, PieceCreate, PieceSell

router = APIRouter()


def promote_pending(db: Session):
    """Promote pending pieces whose delivery_date has arrived to in_stock."""
    db.query(PieceModel).filter(
        PieceModel.status == "pending",
        PieceModel.delivery_date <= date.today(),
    ).update({"status": "in_stock"}, synchronize_session=False)
    db.commit()


@router.get("/", response_model=List[Piece])
def list_pieces(sausage_id: Optional[int] = None, status: Optional[str] = None, db: Session = Depends(get_db)):
    promote_pending(db)
    q = db.query(PieceModel)
    if sausage_id:
        q = q.filter(PieceModel.sausage_id == sausage_id)
    if status:
        q = q.filter(PieceModel.status == status)
    return q.order_by(PieceModel.expiration_date.asc()).all()


@router.post("/", response_model=List[Piece], status_code=201)
def add_pieces(piece: PieceCreate, db: Session = Depends(get_db)):
    sausage = db.query(SausageModel).filter(SausageModel.id == piece.sausage_id).first()
    if not sausage:
        raise HTTPException(status_code=404, detail="Sausage not found")
    fields = piece.model_dump(exclude={"quantity"})
    if piece.delivery_date and piece.delivery_date > date.today():
        fields["status"] = "pending"
    new_pieces = [PieceModel(**fields) for _ in range(piece.quantity)]
    db.add_all(new_pieces)
    db.commit()
    for p in new_pieces:
        db.refresh(p)
    return new_pieces


@router.post("/sell", response_model=List[Piece])
def sell_pieces(sell: PieceSell, db: Session = Depends(get_db)):
    promote_pending(db)
    all_in_stock = (
        db.query(PieceModel)
        .filter(
            PieceModel.sausage_id == sell.sausage_id,
            PieceModel.status == "in_stock",
            PieceModel.expiration_date >= date.today(),
        )
        .order_by(PieceModel.expiration_date.asc())
        .all()
    )
    selected = []
    accumulated = 0.0
    for p in all_in_stock:
        selected.append(p)
        accumulated += p.weight_grams
        if accumulated >= sell.weight_grams:
            break
    if accumulated < sell.weight_grams:
        raise HTTPException(status_code=400, detail=f"Only {accumulated}g in stock")
    now = datetime.now(timezone.utc)
    for p in selected:
        p.status = "sold"
        p.sold_at = now
    db.commit()
    for p in selected:
        db.refresh(p)
    return selected


@router.post("/discard-expired", status_code=200)
def discard_expired(db: Session = Depends(get_db)):
    expired = (
        db.query(PieceModel)
        .filter(PieceModel.status == "in_stock", PieceModel.expiration_date < date.today())
        .all()
    )
    for p in expired:
        p.status = "discarded"
    db.commit()
    return {"discarded": len(expired)}


@router.delete("/{piece_id}", status_code=204)
def delete_piece(piece_id: int, db: Session = Depends(get_db)):
    piece = db.query(PieceModel).filter(PieceModel.id == piece_id).first()
    if not piece:
        raise HTTPException(status_code=404, detail="Piece not found")
    db.delete(piece)
    db.commit()
