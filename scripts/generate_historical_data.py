"""
Generate historical sales and restocking data from Jan 1, 2026 to Mar 20, 2026.
- Sales follow a normal distribution (per sausage) with variance
- 50% of total sales fall on Fridays and Saturdays
- Restocking happens on Mondays and Thursdays
- Sales consume existing in_stock pieces (FIFO by expiry), matching the app's sell logic
- Inserts directly into MySQL with historical timestamps
"""

import mysql.connector
from datetime import date, timedelta, datetime
import random

random.seed(42)

# -- DB connection --
conn = mysql.connector.connect(
    host='localhost', user='sausage_user',
    password='sausage_pass', database='sausage_inventory'
)
cursor = conn.cursor()

# -- Sausages --
sausages = [
    {"id": 1,  "name": "Lauantaimakkara", "category": "Sausages for Frying"},
    {"id": 2,  "name": "Bratwurst",        "category": "Sausages for Frying"},
    {"id": 3,  "name": "Chorizo",          "category": "Air Dried Sausages"},
    {"id": 4,  "name": "Mortadella",       "category": "Sliced Cold Cuts"},
    {"id": 5,  "name": "Pepperoni",        "category": "Air Dried Sausages"},
    {"id": 6,  "name": "Kielbasa",         "category": "Sausages for Frying"},
    {"id": 7,  "name": "Andouille",        "category": "Air Dried Sausages"},
    {"id": 8,  "name": "Salami",           "category": "Sliced Cold Cuts"},
    {"id": 9,  "name": "Merguez",          "category": "Air Dried Sausages"},
    {"id": 10, "name": "Frankfurter",      "category": "Sausages for Frying"},
    {"id": 11, "name": "Prosciutto",       "category": "Sliced Cold Cuts"},
    {"id": 12, "name": "Keitetty kieli",   "category": "Sliced Cold Cuts"},
]

# Shelf life in days
SHELF_LIFE = {
    "Sausages for Frying": 14,
    "Air Dried Sausages":  90,
    "Sliced Cold Cuts":    30,
}

# Typical unit weight per sausage in grams (mean, std) — between 500g and 5000g
UNIT_WEIGHT = {
    1:  (1000, 100),   # Lauantaimakkara — 1kg ring bologna
    2:  (500,  50),    # Bratwurst — 500g pack
    3:  (500,  50),    # Chorizo — 500g stick
    4:  (2000, 200),   # Mortadella — 2kg whole piece
    5:  (1000, 100),   # Pepperoni — 1kg stick
    6:  (1000, 100),   # Kielbasa — 1kg sausage
    7:  (500,  50),    # Andouille — 500g link
    8:  (1500, 150),   # Salami — 1.5kg whole salami
    9:  (500,  50),    # Merguez — 500g pack
    10: (500,  50),    # Frankfurter — 500g pack
    11: (2000, 300),   # Prosciutto — 2kg leg portion
    12: (1500, 200),   # Keitetty kieli — 1.5kg whole tongue
}

def unit_weight(sausage_id: int) -> float:
    mean, std = UNIT_WEIGHT[sausage_id]
    return round(max(500, random.gauss(mean, std)))

# Base daily sales in pieces (mean, std) — weekday baseline
BASE_SALES = {
    1:  (8, 3.0),
    2:  (5, 2.0),
    3:  (4, 1.8),
    4:  (3, 1.5),
    5:  (4, 1.8),
    6:  (5, 2.0),
    7:  (3, 1.5),
    8:  (4, 1.8),
    9:  (3, 1.5),
    10: (6, 2.5),
    11: (2, 1.0),
    12: (1, 0.7),
}

# -- Date range --
start = date(2026, 1, 1)
end   = date(2026, 3, 21)  # exclusive
days  = [(start + timedelta(days=i)) for i in range((end - start).days)]

# -- Compute Fri/Sat multiplier so they account for exactly 50% of total sales --
fri_sat_count = sum(1 for d in days if d.weekday() in (4, 5))
other_count   = len(days) - fri_sat_count
FRI_SAT_MULT  = other_count / fri_sat_count

def day_multiplier(d: date) -> float:
    return FRI_SAT_MULT if d.weekday() in (4, 5) else 1.0

def sample_sales(sausage_id: int, d: date) -> int:
    mean, std = BASE_SALES[sausage_id]
    raw = random.gauss(mean * day_multiplier(d), std * day_multiplier(d))
    return max(0, round(raw))

# -- Restock logic --
RESTOCK_DAYS = {0, 3}  # Monday, Thursday
RESTOCK_BUFFER_DAYS = 5

def restock_quantity(sausage_id: int, mult: float) -> int:
    mean, _ = BASE_SALES[sausage_id]
    return max(2, round(mean * mult * RESTOCK_BUFFER_DAYS))

# -- In-memory piece tracking --
# piece: {id, sausage_id, expiration_date, weight_grams, status}
next_id = 1
pieces: dict[int, dict] = {}  # id -> piece

def insert_piece(sausage_id, production_date, expiration_date, weight_grams, created_at):
    global next_id
    cursor.execute("""
        INSERT INTO pieces (sausage_id, production_date, expiration_date, weight_grams, status, created_at, sold_at)
        VALUES (%s, %s, %s, %s, 'in_stock', %s, NULL)
    """, (sausage_id, production_date, expiration_date, weight_grams, created_at))
    pid = cursor.lastrowid
    pieces[pid] = {"id": pid, "sausage_id": sausage_id, "expiration_date": expiration_date, "status": "in_stock"}
    next_id += 1
    return pid

def sell_piece(piece_id, sold_at):
    cursor.execute("UPDATE pieces SET status='sold', sold_at=%s WHERE id=%s", (sold_at, piece_id))
    pieces[piece_id]["status"] = "sold"

def discard_piece(piece_id):
    cursor.execute("UPDATE pieces SET status='discarded' WHERE id=%s", (piece_id,))
    pieces[piece_id]["status"] = "discarded"

def in_stock_for(sausage_id: int, today: date):
    """Return non-expired in_stock pieces for sausage sorted FIFO by expiry."""
    return sorted(
        [p for p in pieces.values()
         if p["sausage_id"] == sausage_id and p["status"] == "in_stock" and p["expiration_date"] >= today],
        key=lambda p: p["expiration_date"]
    )

def discard_expired(today: date):
    """Discard all in_stock pieces whose expiration_date has passed."""
    expired = [p for p in pieces.values() if p["status"] == "in_stock" and p["expiration_date"] < today]
    for p in expired:
        discard_piece(p["id"])
    return len(expired)

print(f"Generating data for {len(days)} days ({start} → {end - timedelta(days=1)})")
print(f"Fri/Sat multiplier: {FRI_SAT_MULT:.2f}x  |  Fri+Sat: {fri_sat_count} days  |  Other: {other_count} days")

total_sold = 0
total_restocked = 0
total_stockouts = 0
total_discarded = 0

for d in days:
    # -- Discard pieces that expired before today --
    total_discarded += discard_expired(d)

    # -- Restock (early morning) --
    if d.weekday() in RESTOCK_DAYS:
        upcoming_mult = FRI_SAT_MULT if d.weekday() == 3 else 1.0
        restock_ts = datetime(d.year, d.month, d.day, 7, 0, 0)
        for s in sausages:
            qty = restock_quantity(s["id"], upcoming_mult)
            shelf = SHELF_LIFE[s["category"]]
            prod_date = d - timedelta(days=random.randint(1, 4))
            exp_date  = d + timedelta(days=shelf)
            for _ in range(qty):
                insert_piece(s["id"], prod_date, exp_date, unit_weight(s["id"]), restock_ts)
            total_restocked += qty

    # -- Sales: consume non-expired in_stock pieces FIFO --
    for s in sausages:
        qty = sample_sales(s["id"], d)
        if qty == 0:
            continue
        available = in_stock_for(s["id"], d)
        actually_sold = min(qty, len(available))
        if actually_sold < qty:
            total_stockouts += qty - actually_sold
        for i in range(actually_sold):
            hour    = random.randint(9, 20)
            minute  = random.randint(0, 59)
            sold_ts = datetime(d.year, d.month, d.day, hour, minute)
            sell_piece(available[i]["id"], sold_ts)
        total_sold += actually_sold

conn.commit()
cursor.close()
conn.close()

print(f"\nDone.")
print(f"  Pieces restocked: {total_restocked}")
print(f"  Pieces sold:      {total_sold}")
print(f"  Pieces discarded: {total_discarded}")
print(f"  Stockouts missed: {total_stockouts}")
remaining_stock = sum(1 for p in pieces.values() if p["status"] == "in_stock")
print(f"  Remaining stock:  {remaining_stock} pieces")
