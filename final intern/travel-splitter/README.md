# Split the Trip — travel expense splitter & manager

Full-stack app: React (Vite) frontend + Node/Express backend with JSON-file storage.

## Run it
```bash
# terminal 1
cd backend && npm install && npm start      # http://localhost:4000

# terminal 2
cd frontend && npm install && npm run dev   # http://localhost:5173
```

## Features
- Multiple trips, each with its own currency and travellers
- Expenses with category, date, payer, equal or custom-amount splits (cent-accurate)
- Live balances and minimal "who pays whom" settle-up list
- Spending summary by category and per person

## API
| Method | Route | Purpose |
|---|---|---|
| GET/POST | /api/trips | list / create trip |
| GET/DELETE | /api/trips/:id | trip with balances & settlements / delete |
| POST/DELETE | /api/trips/:id/members(/:mid) | add / remove traveller |
| POST/DELETE | /api/trips/:id/expenses(/:eid) | add / delete expense |

## Next steps
Replace `data.json` with PostgreSQL/MongoDB, add auth (JWT), edit expenses, receipts upload, CSV export.
