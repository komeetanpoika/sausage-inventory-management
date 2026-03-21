"""Re-generate sausage inventory: update sausage attributes + fresh inventory entries."""
import os, sys, random
from datetime import date, datetime, timedelta

sys.path.insert(0, os.path.dirname(__file__))
os.environ.setdefault("DATABASE_URL", "mysql+pymysql://sausage_user:sausage_pass@localhost:3306/sausage_inventory")

from app.db.database import SessionLocal
from app.models.sausage import Sausage
from app.models.inventory import InventoryEntry

db = SessionLocal()

# --- Sausage data with new attributes ---
SAUSAGES = [
    dict(id=1,  name="Lauantaimakkara", category="Sausages for Frying",  unit="kg", price_per_unit=6.50,  unit_weight=0.400, batch_number="LM-2024-01", production_date=date(2024, 1, 8),  expiration_date=date(2024, 3, 8)),
    dict(id=2,  name="Bratwurst",       category="Sausages for Frying",  unit="kg", price_per_unit=9.90,  unit_weight=0.300, batch_number="BW-2024-02", production_date=date(2024, 1, 10), expiration_date=date(2024, 3, 15)),
    dict(id=3,  name="Chorizo",         category="Air Dried Sausages",   unit="kg", price_per_unit=14.50, unit_weight=0.250, batch_number="CH-2024-01", production_date=date(2024, 1, 5),  expiration_date=date(2024, 6, 5)),
    dict(id=4,  name="Mortadella",      category="Sliced Cold Cuts",     unit="kg", price_per_unit=11.20, unit_weight=0.200, batch_number="MO-2024-03", production_date=date(2024, 1, 12), expiration_date=date(2024, 2, 28)),
    dict(id=5,  name="Pepperoni",       category="Air Dried Sausages",   unit="kg", price_per_unit=13.00, unit_weight=0.180, batch_number="PE-2024-01", production_date=date(2024, 1, 3),  expiration_date=date(2024, 5, 3)),
    dict(id=6,  name="Kielbasa",        category="Sausages for Frying",  unit="kg", price_per_unit=8.80,  unit_weight=0.350, batch_number="KI-2024-02", production_date=date(2024, 1, 15), expiration_date=date(2024, 3, 20)),
    dict(id=7,  name="Andouille",       category="Air Dried Sausages",   unit="kg", price_per_unit=12.70, unit_weight=0.220, batch_number="AN-2024-01", production_date=date(2024, 1, 7),  expiration_date=date(2024, 4, 7)),
    dict(id=8,  name="Salami",          category="Sliced Cold Cuts",     unit="kg", price_per_unit=15.90, unit_weight=0.160, batch_number="SA-2024-02", production_date=date(2024, 1, 9),  expiration_date=date(2024, 7, 9)),
    dict(id=9,  name="Merguez",         category="Air Dried Sausages",   unit="kg", price_per_unit=10.50, unit_weight=0.280, batch_number="ME-2024-01", production_date=date(2024, 1, 11), expiration_date=date(2024, 3, 11)),
    dict(id=10, name="Frankfurter",     category="Sausages for Frying",  unit="kg", price_per_unit=7.40,  unit_weight=0.120, batch_number="FR-2024-03", production_date=date(2024, 1, 14), expiration_date=date(2024, 3, 28)),
    dict(id=11, name="Prosciutto",      category="Sliced Cold Cuts",     unit="kg", price_per_unit=22.00, unit_weight=0.100, batch_number="PR-2024-01", production_date=date(2024, 1, 6),  expiration_date=date(2024, 8, 6)),
]

print("Updating sausage attributes...")
for data in SAUSAGES:
    s = db.query(Sausage).filter(Sausage.id == data["id"]).first()
    if s:
        for k, v in data.items():
            if k != "id":
                setattr(s, k, v)
db.commit()
print(f"  Updated {len(SAUSAGES)} sausages")

# --- Clear old inventory ---
print("Clearing old inventory entries...")
deleted = db.query(InventoryEntry).delete()
db.commit()
print(f"  Deleted {deleted} entries")

# --- Generate 2 months of inventory ---
START = datetime(2024, 1, 1)
END   = datetime(2024, 3, 1)
sausage_ids = [s["id"] for s in SAUSAGES]

# Popularity weights
WEIGHTS = {1: 10, 2: 7, 3: 6, 4: 5, 5: 6, 6: 8, 7: 4, 8: 5, 9: 4, 10: 9, 11: 3}

entries = []

# Initial restock for each sausage on day 1
for sid in sausage_ids:
    entries.append(InventoryEntry(
        sausage_id=sid,
        quantity=round(random.uniform(10, 30), 2),
        change_type="restock",
        note="Initial stock",
        created_at=START,
    ))

# Daily sales + periodic restocks
current = START + timedelta(days=1)
stock = {sid: round(random.uniform(10, 30), 2) for sid in sausage_ids}

while current < END:
    is_weekend = current.weekday() >= 5
    day_sales = random.randint(6, 14) if is_weekend else random.randint(3, 8)

    sold_ids = random.choices(sausage_ids, weights=[WEIGHTS[i] for i in sausage_ids], k=day_sales)
    for sid in sold_ids:
        qty = round(random.uniform(0.1, 2.5), 2)
        stock[sid] = stock.get(sid, 0) - qty
        entries.append(InventoryEntry(
            sausage_id=sid,
            quantity=qty,
            change_type="sale",
            created_at=current + timedelta(hours=random.randint(8, 18), minutes=random.randint(0, 59)),
        ))

    # Restock if low
    for sid in sausage_ids:
        if stock.get(sid, 0) < 3:
            qty = round(random.uniform(15, 35), 2)
            stock[sid] = stock.get(sid, 0) + qty
            entries.append(InventoryEntry(
                sausage_id=sid,
                quantity=qty,
                change_type="restock",
                note="Low stock reorder",
                created_at=current + timedelta(hours=7),
            ))

    current += timedelta(days=1)

db.bulk_save_objects(entries)
db.commit()
db.close()
print(f"  Generated {len(entries)} inventory entries")
print("Done.")
