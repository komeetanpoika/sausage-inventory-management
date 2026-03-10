from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from typing import List, Optional
from datetime import datetime, timezone
from app.db.database import get_db
from app.models.piece import SausagePiece as PieceModel
from app.models.sausage import Sausage as SausageModel
from app.schemas.piece import Piece, PieceCreate, PieceSell

router = APIRouter()


@router.get("/", response_model=List[Piece])
def list_pieces(sausage_id: Optional[int] = None, status: Optional[str] = None, db: Session = Depends(get_db)):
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
    new_pieces = [PieceModel(**fields) for _ in range(piece.quantity)]
    db.add_all(new_pieces)
    db.commit()
    for p in new_pieces:
        db.refresh(p)
    return new_pieces


@router.post("/sell", response_model=List[Piece])
def sell_pieces(sell: PieceSell, db: Session = Depends(get_db)):
    pieces = (
        db.query(PieceModel)
        .filter(PieceModel.sausage_id == sell.sausage_id, PieceModel.status == "in_stock")
        .order_by(PieceModel.expiration_date.asc())
        .limit(sell.quantity)
        .all()
    )
    if len(pieces) < sell.quantity:
        raise HTTPException(status_code=400, detail=f"Only {len(pieces)} piece(s) in stock")
    now = datetime.now(timezone.utc)
    for p in pieces:
        p.status = "sold"
        p.sold_at = now
    db.commit()
    for p in pieces:
        db.refresh(p)
    return pieces


@router.delete("/{piece_id}", status_code=204)
def delete_piece(piece_id: int, db: Session = Depends(get_db)):
    piece = db.query(PieceModel).filter(PieceModel.id == piece_id).first()
    if not piece:
        raise HTTPException(status_code=404, detail="Piece not found")
    db.delete(piece)
    db.commit()
