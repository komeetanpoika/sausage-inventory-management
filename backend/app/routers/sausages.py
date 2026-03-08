from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from typing import List
from app.db.database import get_db
from app.models.sausage import Sausage as SausageModel
from app.schemas.sausage import Sausage, SausageCreate, SausageUpdate

router = APIRouter()


@router.get("/", response_model=List[Sausage])
def list_sausages(db: Session = Depends(get_db)):
    return db.query(SausageModel).all()


@router.get("/{sausage_id}", response_model=Sausage)
def get_sausage(sausage_id: int, db: Session = Depends(get_db)):
    sausage = db.query(SausageModel).filter(SausageModel.id == sausage_id).first()
    if not sausage:
        raise HTTPException(status_code=404, detail="Sausage not found")
    return sausage


@router.post("/", response_model=Sausage, status_code=201)
def create_sausage(sausage: SausageCreate, db: Session = Depends(get_db)):
    db_sausage = SausageModel(**sausage.model_dump())
    db.add(db_sausage)
    db.commit()
    db.refresh(db_sausage)
    return db_sausage


@router.patch("/{sausage_id}", response_model=Sausage)
def update_sausage(sausage_id: int, updates: SausageUpdate, db: Session = Depends(get_db)):
    sausage = db.query(SausageModel).filter(SausageModel.id == sausage_id).first()
    if not sausage:
        raise HTTPException(status_code=404, detail="Sausage not found")
    for field, value in updates.model_dump(exclude_unset=True).items():
        setattr(sausage, field, value)
    db.commit()
    db.refresh(sausage)
    return sausage


@router.delete("/{sausage_id}", status_code=204)
def delete_sausage(sausage_id: int, db: Session = Depends(get_db)):
    sausage = db.query(SausageModel).filter(SausageModel.id == sausage_id).first()
    if not sausage:
        raise HTTPException(status_code=404, detail="Sausage not found")
    db.delete(sausage)
    db.commit()
