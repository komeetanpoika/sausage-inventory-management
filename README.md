# Sausage Inventory Management

A web app for tracking sausage stock — built with FastAPI, React, and MySQL.

## Setup

### Database
Create the MySQL database:
```sql
CREATE DATABASE sausage_inventory;
```

### Backend
```bash
cd backend
python -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env   # then edit DATABASE_URL
uvicorn app.main:app --reload
```
API runs at http://localhost:8000. Docs at http://localhost:8000/docs.

### Frontend
```bash
cd frontend
npm install
npm run dev
```
App runs at http://localhost:5173.

## API Routes

| Method | Path | Description |
|--------|------|-------------|
| GET | `/sausages/` | List all sausages |
| POST | `/sausages/` | Create a sausage |
| PATCH | `/sausages/{id}` | Update a sausage |
| DELETE | `/sausages/{id}` | Delete a sausage |
| GET | `/inventory/` | List all inventory entries |
| POST | `/inventory/` | Add a restock or sale entry |
| GET | `/inventory/stock` | Current stock levels per sausage |
