# Enterprise Order-to-Cash Integration Hub

## Original problem statement
Build a MuleSoft/Boomi-style enterprise integration portfolio project that simulates order-to-cash with CRM/ERP/Warehouse simulators, integration orchestration, canonical data model, correlation IDs, idempotency, retries with exponential backoff, DLQ, replay, and an operations dashboard.

## User personas
- Integration engineer showcasing this in an interview.
- Operations user interacting with the dashboard/DLQ.

## Core requirements
- Source system (Order Portal) → `POST /api/orders`
- Simulators: CRM, ERP, Warehouse (MongoDB-backed)
- Orchestration: validate → correlationId → idempotency → CRM lookup → transform → ERP submit → Warehouse dispatch → CRM update → audit
- Enterprise patterns: canonical model, content-based routing, retry+backoff, timeouts, DLQ, replay, exception handling, structured logs
- Failure injection: query params + dashboard toggles
- API-key auth (`x-api-key`)
- Ops dashboard: KPIs, transactions table with journey drawer, DLQ with replay, simulator controls
- OpenAPI docs (`/docs`)
- Minimal pytest coverage

## Implemented (v1 – Feb 2026)
- FastAPI backend (`/app/backend/server.py`) with all endpoints, orchestration, retry helper, DLQ, replay, metrics
- MongoDB-backed CRM/ERP/Warehouse collections + seed customers
- React dashboard: Landing, Overview, Order Portal, Transactions (+ drawer with journey timeline), DLQ (+ replay), Simulators
- Dark "terminal/technical" theme with Chivo + IBM Plex + JetBrains Mono
- pytest integration tests (`/app/backend/tests/test_integration.py`)
- README covering business problem, architecture, patterns, contracts, error handling, security, observability, testing, deployment

## Backlog (P1 / P2)
- P1: Charts on dashboard (recharts) — hourly TPM + success/failure sparkline
- P1: Export DLQ entries as JSON
- P2: Webhook subscription for transaction events (SNS/EventBridge style)
- P2: Role-based auth for the dashboard
- P2: Circuit breaker per downstream
