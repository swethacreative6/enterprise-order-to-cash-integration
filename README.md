# Enterprise Order-to-Cash Integration Hub

A production-style **MuleSoft / Boomi–flavoured** portfolio project that simulates
an enterprise integration landscape and orchestrates a customer order across
CRM, ERP and Warehouse systems. 

See `/app/memory/PRD.md` and the in-app OpenAPI docs at `{BACKEND_URL}/docs`.

## Quick start

- Frontend: http://localhost:3000 (also served from `REACT_APP_BACKEND_URL`)
- Backend:  http://localhost:8001, docs at `/docs`
- API auth: header `x-api-key: <API_KEY>` (see `backend/.env`)

## Integration patterns implemented

- Canonical data model & transformation
- Correlation ID + transaction ID
- Schema validation (Pydantic)
- Idempotency via `Idempotency-Key`
- Retries with exponential backoff + jitter
- Timeouts + centralized exception handling
- Dead-letter queue with replay
- Content-based routing (warehouse by country)
- Structured logging + audit history
- Operations dashboard with KPIs, journey drawer, DLQ, simulator controls

## Tests

```bash
cd /app/backend && pytest tests/ -q
```

Covers: successful transaction, validation failure, duplicate/idempotency,
ERP failure → DLQ → replay, warehouse retry-to-DLQ, simulator toggle.
