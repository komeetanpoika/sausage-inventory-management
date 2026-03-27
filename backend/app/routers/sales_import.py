from fastapi import APIRouter, Depends, HTTPException, UploadFile, File
from sqlalchemy.orm import Session
from pydantic import BaseModel
from typing import Optional
from datetime import date, datetime, timezone
import io
import openpyxl

from app.db.database import get_db
from app.models.piece import SausagePiece as PieceModel
from app.models.sausage import Sausage as SausageModel

router = APIRouter()


class ParsedSaleRow(BaseModel):
    raw_name: str
    ean: Optional[str]
    sales_euros: float
    quantity: float
    unit: str  # "kg" or "pcs"
    weight_per_piece_grams: float  # used when unit="pcs"
    matched_sausage_id: Optional[int]
    matched_sausage_name: Optional[str]


class ImportSaleRow(BaseModel):
    sausage_id: int
    sales_euros: float
    quantity: float
    unit: str  # "kg" or "pcs"
    weight_per_piece_grams: float


class ImportSalesRequest(BaseModel):
    rows: list[ImportSaleRow]


def _match_sausage(name: str, ean: Optional[str], sausages: list) -> Optional[SausageModel]:
    if ean:
        for s in sausages:
            if s.ean and s.ean.strip() == ean.strip():
                return s
    name_lower = name.lower().strip()
    for s in sausages:
        if s.name.lower().strip() == name_lower:
            return s
    for s in sausages:
        if name_lower in s.name.lower() or s.name.lower() in name_lower:
            return s
    return None


def _to_weight_grams(quantity: float, unit: str, weight_per_piece_grams: float) -> float:
    if unit == "kg":
        return quantity * 1000
    return quantity * weight_per_piece_grams


@router.post("/parse", response_model=list[ParsedSaleRow])
async def parse_sales_file(file: UploadFile = File(...), db: Session = Depends(get_db)):
    content = await file.read()
    try:
        wb = openpyxl.load_workbook(io.BytesIO(content), data_only=True)
    except Exception:
        raise HTTPException(status_code=400, detail="Could not read Excel file")

    ws = wb.active
    sausages = db.query(SausageModel).all()

    rows: list[ParsedSaleRow] = []
    for i, row in enumerate(ws.iter_rows(min_row=2, values_only=True)):
        if not row or row[0] is None:
            continue
        raw_name = str(row[0]).strip()
        ean = str(row[1]).strip() if row[1] is not None else None
        try:
            sales_euros = float(row[2]) if row[2] is not None else 0.0
        except (ValueError, TypeError):
            sales_euros = 0.0
        try:
            quantity = float(row[3]) if row[3] is not None else 0.0
        except (ValueError, TypeError):
            quantity = 0.0

        # Guess unit: if quantity looks like a whole number assume pieces, else kg
        unit = "pcs" if quantity == int(quantity) and quantity < 100 else "kg"

        match = _match_sausage(raw_name, ean, sausages)
        rows.append(ParsedSaleRow(
            raw_name=raw_name,
            ean=ean,
            sales_euros=sales_euros,
            quantity=quantity,
            unit=unit,
            weight_per_piece_grams=1000.0,
            matched_sausage_id=match.id if match else None,
            matched_sausage_name=match.name if match else None,
        ))

    return rows


@router.post("/import")
def import_sales(body: ImportSalesRequest, db: Session = Depends(get_db)):
    now = datetime.now(timezone.utc)
    total_sold = 0

    for row in body.rows:
        weight_grams = _to_weight_grams(row.quantity, row.unit, row.weight_per_piece_grams)
        if weight_grams <= 0:
            continue

        pieces = (
            db.query(PieceModel)
            .filter(
                PieceModel.sausage_id == row.sausage_id,
                PieceModel.status == "in_stock",
                PieceModel.expiration_date >= date.today(),
            )
            .order_by(PieceModel.expiration_date.asc())
            .all()
        )

        remaining = weight_grams
        for p in pieces:
            if remaining <= 0:
                break
            p.status = "sold"
            p.sold_at = now
            remaining -= p.weight_grams
            total_sold += 1

    db.commit()
    return {"sold_pieces": total_sold}
