import base64
import os
import json
from fastapi import APIRouter, Depends, UploadFile, File, HTTPException
from sqlalchemy.orm import Session
from typing import List, Optional
from pydantic import BaseModel
from datetime import date
import anthropic

from app.db.database import get_db
from app.models.sausage import Sausage as SausageModel
from app.models.piece import SausagePiece as PieceModel

router = APIRouter()


class ParsedItem(BaseModel):
    raw_name: str
    matched_sausage_id: Optional[int] = None
    matched_sausage_name: Optional[str] = None
    weight_grams: int
    quantity: int
    production_date: str
    expiration_date: str


class ParseResponse(BaseModel):
    items: List[ParsedItem]
    raw_text: str


class ImportItem(BaseModel):
    sausage_id: int
    weight_grams: int
    quantity: int
    production_date: str
    expiration_date: str


class ImportRequest(BaseModel):
    items: List[ImportItem]


@router.post("/parse", response_model=ParseResponse)
async def parse_shipping_list(
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
):
    api_key = os.environ.get("ANTHROPIC_API_KEY")
    if not api_key:
        raise HTTPException(status_code=500, detail="ANTHROPIC_API_KEY not configured")

    contents = await file.read()
    b64 = base64.standard_b64encode(contents).decode("utf-8")

    ext = (file.filename or "").lower()
    if ext.endswith(".png"):
        media_type = "image/png"
    elif ext.endswith(".webp"):
        media_type = "image/webp"
    elif ext.endswith(".gif"):
        media_type = "image/gif"
    else:
        media_type = "image/jpeg"

    sausages = db.query(SausageModel).all()
    sausage_list = "\n".join(f"- id={s.id}: {s.name}" for s in sausages)

    prompt = f"""You are parsing a sausage shipping list / delivery note image.

Extract every line item from the image. For each item return:
- raw_name: the product name exactly as written
- weight_grams: weight per piece in grams (integer). If given in kg, convert to grams.
- quantity: number of pieces (integer, default 1 if not specified)
- production_date: ISO date YYYY-MM-DD (use today {date.today()} if not found)
- expiration_date: ISO date YYYY-MM-DD (use 14 days from production if not found)

Then match each raw_name to one of these known sausages (by closest name similarity):
{sausage_list}

Return ONLY valid JSON in this exact format, no markdown, no explanation:
{{
  "raw_text": "<verbatim text you read from the image>",
  "items": [
    {{
      "raw_name": "...",
      "matched_sausage_id": <int or null>,
      "matched_sausage_name": "<matched name or null>",
      "weight_grams": <int>,
      "quantity": <int>,
      "production_date": "YYYY-MM-DD",
      "expiration_date": "YYYY-MM-DD"
    }}
  ]
}}"""

    client_ai = anthropic.Anthropic(api_key=api_key)
    try:
        response = client_ai.messages.create(
            model="claude-opus-4-6",
            max_tokens=4096,
            messages=[
                {
                    "role": "user",
                    "content": [
                        {
                            "type": "image",
                            "source": {
                                "type": "base64",
                                "media_type": media_type,
                                "data": b64,
                            },
                        },
                        {"type": "text", "text": prompt},
                    ],
                }
            ],
        )
    except anthropic.APIStatusError as e:
        raise HTTPException(status_code=502, detail=str(e.message))

    text = next((b.text for b in response.content if b.type == "text"), "")
    # Strip markdown code fences if present
    stripped = text.strip()
    if stripped.startswith("```"):
        stripped = stripped.split("\n", 1)[-1]
        stripped = stripped.rsplit("```", 1)[0].strip()
    try:
        data = json.loads(stripped)
    except json.JSONDecodeError:
        raise HTTPException(status_code=422, detail=f"Could not parse AI response: {text[:300]}")

    return ParseResponse(**data)


@router.post("/import", status_code=201)
def import_shipping_items(body: ImportRequest, db: Session = Depends(get_db)):
    created = 0
    for item in body.items:
        sausage = db.query(SausageModel).filter(SausageModel.id == item.sausage_id).first()
        if not sausage:
            continue
        pieces = [
            PieceModel(
                sausage_id=item.sausage_id,
                weight_grams=item.weight_grams,
                production_date=item.production_date,
                expiration_date=item.expiration_date,
                status="in_stock",
            )
            for _ in range(item.quantity)
        ]
        db.add_all(pieces)
        created += len(pieces)
    db.commit()
    return {"created": created}
