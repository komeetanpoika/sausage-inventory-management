from fastapi import APIRouter, Depends, HTTPException, UploadFile, File
from sqlalchemy.orm import Session
from typing import List
from pathlib import Path
import shutil
import os
from app.db.database import get_db
from app.models.sausage import Sausage as SausageModel
from app.schemas.sausage import Sausage, SausageCreate, SausageUpdate

IMAGES_DIR = Path("static/images")
IMAGES_DIR.mkdir(parents=True, exist_ok=True)
ALLOWED_EXTENSIONS = {".jpg", ".jpeg", ".png", ".webp"}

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


@router.post("/{sausage_id}/image", response_model=Sausage)
async def upload_image(sausage_id: int, file: UploadFile = File(...), db: Session = Depends(get_db)):
    sausage = db.query(SausageModel).filter(SausageModel.id == sausage_id).first()
    if not sausage:
        raise HTTPException(status_code=404, detail="Sausage not found")
    ext = os.path.splitext(file.filename or "")[1].lower()
    if ext not in ALLOWED_EXTENSIONS:
        raise HTTPException(status_code=400, detail="Only jpg, png, webp files are allowed")
    # Remove old image if it exists and has a different extension
    for old in IMAGES_DIR.glob(f"{sausage_id}.*"):
        old.unlink()
    filepath = IMAGES_DIR / f"{sausage_id}{ext}"
    with open(filepath, "wb") as f:
        shutil.copyfileobj(file.file, f)
    sausage.image_url = f"/static/images/{sausage_id}{ext}"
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
