"""
Enterprise Order-to-Cash Integration Hub
-----------------------------------------
Simulates a MuleSoft/Boomi style integration platform with:
- Source system (Customer Order Portal)
- CRM / ERP / Warehouse simulators (MongoDB-backed)
- Orchestration engine implementing canonical model, transformation,
  content-based routing, idempotency, exponential-backoff retry, timeouts,
  dead-letter queue, centralized exception handling, structured logging,
  and full audit history.
"""

from __future__ import annotations

import asyncio
import logging
import os
import random
import time
import uuid
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, List, Optional

from dotenv import load_dotenv
from fastapi import APIRouter, Depends, FastAPI, Header, HTTPException, Query, Request, status
from fastapi.responses import JSONResponse
from motor.motor_asyncio import AsyncIOMotorClient
from pydantic import BaseModel, ConfigDict, EmailStr, Field, ValidationError, field_validator
from starlette.middleware.cors import CORSMiddleware

# ---------------------------------------------------------------------------
# Bootstrap
# ---------------------------------------------------------------------------
ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / ".env")

MONGO_URL = os.environ["MONGO_URL"]
DB_NAME = os.environ["DB_NAME"]
API_KEY = os.environ["API_KEY"]
MAX_RETRIES = int(os.environ.get("MAX_RETRIES", "3"))
RETRY_BASE_DELAY_MS = int(os.environ.get("RETRY_BASE_DELAY_MS", "200"))
DOWNSTREAM_TIMEOUT_MS = int(os.environ.get("DOWNSTREAM_TIMEOUT_MS", "1500"))

client = AsyncIOMotorClient(MONGO_URL)
db = client[DB_NAME]

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s | %(levelname)s | %(name)s | %(message)s",
)
logger = logging.getLogger("o2c-hub")

app = FastAPI(
    title="Enterprise Order-to-Cash Integration Hub",
    description=(
        "MuleSoft/Boomi-style integration hub demonstrating canonical data "
        "model, correlation IDs, idempotency, retries with exponential "
        "backoff, dead-letter queue, replay and full transaction tracing."
    ),
    version="1.0.0",
)
api_router = APIRouter(prefix="/api")


def now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


# ---------------------------------------------------------------------------
# Auth
# ---------------------------------------------------------------------------
PUBLIC_PATHS = {"/api/health", "/api/openapi-info"}


async def require_api_key(request: Request, x_api_key: Optional[str] = Header(default=None)) -> None:
    if request.url.path in PUBLIC_PATHS:
        return
    if x_api_key != API_KEY:
        raise HTTPException(status_code=401, detail="Invalid or missing x-api-key header")


# ---------------------------------------------------------------------------
# Models — Source system contract
# ---------------------------------------------------------------------------
class OrderItem(BaseModel):
    sku: str
    quantity: int = Field(gt=0)
    price: float = Field(gt=0)


class ShippingAddress(BaseModel):
    country: str
    state: str


class OrderRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")
    customerId: str
    email: EmailStr
    items: List[OrderItem] = Field(min_length=1)
    shippingAddress: ShippingAddress

    @field_validator("customerId")
    @classmethod
    def _cust_id(cls, v: str) -> str:
        if not v.strip():
            raise ValueError("customerId is required")
        return v


class SimulatorConfig(BaseModel):
    crm_fail_mode: Optional[str] = None  # None|"500"|"401"|"timeout"
    erp_fail_mode: Optional[str] = None
    warehouse_fail_mode: Optional[str] = None


# ---------------------------------------------------------------------------
# Seed data
# ---------------------------------------------------------------------------
SEED_CUSTOMERS = [
    {
        "customerId": "CUST-1001",
        "name": "John Carter",
        "email": "john@example.com",
        "tier": "GOLD",
        "creditLimit": 25000,
        "region": "AMER",
    },
    {
        "customerId": "CUST-1002",
        "name": "Amelia Zhao",
        "email": "amelia@example.com",
        "tier": "SILVER",
        "creditLimit": 10000,
        "region": "APAC",
    },
    {
        "customerId": "CUST-1003",
        "name": "Marco Rossi",
        "email": "marco@example.com",
        "tier": "PLATINUM",
        "creditLimit": 100000,
        "region": "EMEA",
    },
]


@app.on_event("startup")
async def seed_and_index() -> None:
    # customers seed
    if await db.crm_customers.count_documents({}) == 0:
        await db.crm_customers.insert_many(SEED_CUSTOMERS)
        logger.info("Seeded %d CRM customers", len(SEED_CUSTOMERS))
    # simulator config
    if await db.simulator_config.count_documents({}) == 0:
        await db.simulator_config.insert_one(
            {"_key": "global", "crm_fail_mode": None, "erp_fail_mode": None, "warehouse_fail_mode": None}
        )
    # indexes
    await db.transactions.create_index("correlationId", unique=True)
    await db.transactions.create_index("idempotencyKey")
    await db.transactions.create_index("status")
    await db.dlq.create_index("correlationId", unique=True)


@app.on_event("shutdown")
async def shutdown_db() -> None:
    client.close()


# ---------------------------------------------------------------------------
# Simulator error helper (deterministic based on config OR per-request override)
# ---------------------------------------------------------------------------
class SimulatedFailure(Exception):
    def __init__(self, code: int, message: str):
        self.code = code
        self.message = message
        super().__init__(f"{code} {message}")


async def _load_sim_config() -> Dict[str, Any]:
    cfg = await db.simulator_config.find_one({"_key": "global"}, {"_id": 0})
    return cfg or {}


def _resolve_mode(request_override: Optional[str], config_mode: Optional[str]) -> Optional[str]:
    return request_override or config_mode


async def _maybe_fail(system: str, mode: Optional[str]) -> None:
    """Deterministically raise a SimulatedFailure based on mode."""
    if not mode:
        return
    if mode == "timeout":
        # Simulate long downstream call that exceeds our client-side timeout
        await asyncio.sleep((DOWNSTREAM_TIMEOUT_MS + 500) / 1000)
        raise SimulatedFailure(504, f"{system} timeout")
    try:
        code = int(mode)
    except ValueError:
        return
    raise SimulatedFailure(code, f"{system} returned HTTP {code}")


# ---------------------------------------------------------------------------
# Simulator "downstream" calls (in-process, MongoDB backed)
# ---------------------------------------------------------------------------
async def crm_lookup_customer(customer_id: str, sim_mode: Optional[str]) -> Dict[str, Any]:
    await _maybe_fail("CRM", sim_mode)
    doc = await db.crm_customers.find_one({"customerId": customer_id}, {"_id": 0})
    if not doc:
        raise SimulatedFailure(404, f"Customer {customer_id} not found in CRM")
    return doc


async def crm_update_order_status(customer_id: str, order_id: str, status_value: str) -> Dict[str, Any]:
    record = {
        "customerId": customer_id,
        "orderId": order_id,
        "status": status_value,
        "updatedAt": now_iso(),
    }
    await db.crm_order_updates.insert_one(record.copy())
    return record


async def erp_submit_order(canonical: Dict[str, Any], sim_mode: Optional[str]) -> Dict[str, Any]:
    await _maybe_fail("ERP", sim_mode)
    erp_order_id = f"ERP-{uuid.uuid4().hex[:10].upper()}"
    doc = {
        "erpOrderId": erp_order_id,
        "correlationId": canonical["correlationId"],
        "customerId": canonical["customer"]["customerId"],
        "totalAmount": canonical["totals"]["grandTotal"],
        "currency": "USD",
        "createdAt": now_iso(),
        "lineItems": canonical["items"],
    }
    await db.erp_orders.insert_one(doc.copy())
    return {"erpOrderId": erp_order_id, "accepted": True}


async def warehouse_dispatch(canonical: Dict[str, Any], erp_order_id: str, sim_mode: Optional[str]) -> Dict[str, Any]:
    await _maybe_fail("WAREHOUSE", sim_mode)
    fulfillment_id = f"WH-{uuid.uuid4().hex[:10].upper()}"
    doc = {
        "fulfillmentId": fulfillment_id,
        "erpOrderId": erp_order_id,
        "correlationId": canonical["correlationId"],
        "destination": canonical["shipping"],
        "items": canonical["items"],
        "warehouse": _route_warehouse(canonical["shipping"]["country"]),
        "createdAt": now_iso(),
    }
    await db.warehouse_fulfillments.insert_one(doc.copy())
    return {"fulfillmentId": fulfillment_id, "accepted": True}


def _route_warehouse(country: str) -> str:
    """Content-based routing: pick warehouse by destination country."""
    mapping = {"US": "WH-DALLAS-01", "CA": "WH-TORONTO-01"}
    if country in mapping:
        return mapping[country]
    if country in {"DE", "FR", "IT", "ES", "UK", "GB"}:
        return "WH-FRANKFURT-01"
    if country in {"IN", "SG", "JP", "AU"}:
        return "WH-SINGAPORE-01"
    return "WH-GLOBAL-01"


# ---------------------------------------------------------------------------
# Canonical Data Model transformer
# ---------------------------------------------------------------------------
def to_canonical(order: OrderRequest, customer: Dict[str, Any], correlation_id: str) -> Dict[str, Any]:
    subtotal = sum(i.price * i.quantity for i in order.items)
    tax = round(subtotal * 0.08, 2)
    grand = round(subtotal + tax, 2)
    return {
        "correlationId": correlation_id,
        "schemaVersion": "1.0",
        "customer": {
            "customerId": customer["customerId"],
            "name": customer.get("name"),
            "email": order.email,
            "tier": customer.get("tier"),
            "region": customer.get("region"),
        },
        "items": [
            {"sku": i.sku, "quantity": i.quantity, "unitPrice": i.price, "lineTotal": round(i.price * i.quantity, 2)}
            for i in order.items
        ],
        "shipping": order.shippingAddress.model_dump(),
        "totals": {"subtotal": round(subtotal, 2), "tax": tax, "grandTotal": grand, "currency": "USD"},
        "createdAt": now_iso(),
    }


# ---------------------------------------------------------------------------
# Retry helper — exponential backoff with timeout
# ---------------------------------------------------------------------------
async def with_retry(
    step_name: str,
    coro_factory,
    journey: List[Dict[str, Any]],
    max_retries: int = MAX_RETRIES,
) -> Any:
    """Run ``coro_factory()`` with retry + timeout. Appends a journey entry."""
    entry: Dict[str, Any] = {"step": step_name, "attempts": 0, "startedAt": now_iso()}
    started = time.time()
    last_err: Optional[str] = None
    for attempt in range(1, max_retries + 1):
        entry["attempts"] = attempt
        try:
            result = await asyncio.wait_for(coro_factory(), timeout=DOWNSTREAM_TIMEOUT_MS / 1000)
            entry.update(
                {
                    "status": "SUCCESS",
                    "finishedAt": now_iso(),
                    "latencyMs": int((time.time() - started) * 1000),
                }
            )
            journey.append(entry)
            logger.info("step=%s attempt=%d status=SUCCESS", step_name, attempt)
            return result
        except (SimulatedFailure, asyncio.TimeoutError) as exc:
            if isinstance(exc, asyncio.TimeoutError):
                code, msg = 504, f"{step_name} client-side timeout"
            else:
                code, msg = exc.code, exc.message
            last_err = f"{code} {msg}"
            logger.warning("step=%s attempt=%d FAILED %s", step_name, attempt, last_err)
            # Non-retriable classes
            if code in (400, 401, 404):
                break
            # Exponential backoff: base * 2^(n-1) with small jitter
            if attempt < max_retries:
                delay = (RETRY_BASE_DELAY_MS * (2 ** (attempt - 1))) / 1000
                delay += random.uniform(0, 0.05)
                await asyncio.sleep(delay)
    entry.update(
        {
            "status": "FAILED",
            "finishedAt": now_iso(),
            "latencyMs": int((time.time() - started) * 1000),
            "error": last_err,
        }
    )
    journey.append(entry)
    raise SimulatedFailure(502, f"{step_name} exhausted retries: {last_err}")


# ---------------------------------------------------------------------------
# Persistence helpers
# ---------------------------------------------------------------------------
async def _persist_transaction(txn: Dict[str, Any]) -> None:
    await db.transactions.update_one({"correlationId": txn["correlationId"]}, {"$set": txn}, upsert=True)


async def _move_to_dlq(txn: Dict[str, Any]) -> None:
    dlq_doc = {
        "correlationId": txn["correlationId"],
        "originalPayload": txn["originalPayload"],
        "lastError": txn.get("lastError"),
        "failedAt": now_iso(),
        "attempts": txn.get("journey", []),
    }
    await db.dlq.update_one({"correlationId": txn["correlationId"]}, {"$set": dlq_doc}, upsert=True)


# ---------------------------------------------------------------------------
# Core orchestration
# ---------------------------------------------------------------------------
async def orchestrate_order(
    order: OrderRequest,
    idempotency_key: Optional[str],
    sim_overrides: Dict[str, Optional[str]],
    correlation_id: Optional[str] = None,
) -> Dict[str, Any]:
    correlation_id = correlation_id or f"corr-{uuid.uuid4().hex[:16]}"
    transaction_id = f"txn-{uuid.uuid4().hex[:12]}"
    started_at = now_iso()
    started_perf = time.time()

    journey: List[Dict[str, Any]] = [
        {"step": "RECEIVED", "status": "SUCCESS", "finishedAt": now_iso(), "latencyMs": 0}
    ]

    txn: Dict[str, Any] = {
        "correlationId": correlation_id,
        "transactionId": transaction_id,
        "idempotencyKey": idempotency_key,
        "sourceSystem": "ORDER_PORTAL",
        "destinationSystem": "ERP+WAREHOUSE+CRM",
        "startedAt": started_at,
        "status": "IN_PROGRESS",
        "originalPayload": order.model_dump(),
        "simOverrides": sim_overrides,
        "journey": journey,
    }
    await _persist_transaction(txn)

    sim_cfg = await _load_sim_config()

    try:
        # Step 2: Validation (already validated by pydantic)
        journey.append({"step": "VALIDATED", "status": "SUCCESS", "finishedAt": now_iso(), "latencyMs": 0})
        await _persist_transaction(txn)

        # Step 3: CRM lookup with retry
        crm_mode = _resolve_mode(sim_overrides.get("simulateCrm"), sim_cfg.get("crm_fail_mode"))
        customer = await with_retry(
            "CRM_LOOKUP", lambda: crm_lookup_customer(order.customerId, crm_mode), journey
        )

        # Step 4: Transform to canonical
        t0 = time.time()
        canonical = to_canonical(order, customer, correlation_id)
        journey.append(
            {
                "step": "TRANSFORMED",
                "status": "SUCCESS",
                "finishedAt": now_iso(),
                "latencyMs": int((time.time() - t0) * 1000),
                "canonical": {"totals": canonical["totals"], "warehouse": _route_warehouse(canonical["shipping"]["country"])},
            }
        )
        await _persist_transaction(txn)

        # Step 5: ERP submit
        erp_mode = _resolve_mode(sim_overrides.get("simulateErp"), sim_cfg.get("erp_fail_mode"))
        erp_result = await with_retry("ERP_SUBMIT", lambda: erp_submit_order(canonical, erp_mode), journey)

        # Step 6: Warehouse dispatch
        wh_mode = _resolve_mode(sim_overrides.get("simulateWarehouse"), sim_cfg.get("warehouse_fail_mode"))
        wh_result = await with_retry(
            "WAREHOUSE_SUBMIT",
            lambda: warehouse_dispatch(canonical, erp_result["erpOrderId"], wh_mode),
            journey,
        )

        # Step 7: CRM update
        await with_retry(
            "CRM_UPDATE",
            lambda: crm_update_order_status(order.customerId, erp_result["erpOrderId"], "CONFIRMED"),
            journey,
        )

        journey.append({"step": "COMPLETED", "status": "SUCCESS", "finishedAt": now_iso(), "latencyMs": 0})
        txn.update(
            {
                "status": "SUCCESS",
                "finishedAt": now_iso(),
                "totalLatencyMs": int((time.time() - started_perf) * 1000),
                "erpOrderId": erp_result["erpOrderId"],
                "fulfillmentId": wh_result["fulfillmentId"],
                "canonical": canonical,
            }
        )
        await _persist_transaction(txn)
        logger.info("orchestration OK correlationId=%s latency=%dms", correlation_id, txn["totalLatencyMs"])
        return txn

    except SimulatedFailure as exc:
        txn.update(
            {
                "status": "FAILED",
                "finishedAt": now_iso(),
                "totalLatencyMs": int((time.time() - started_perf) * 1000),
                "lastError": f"{exc.code} {exc.message}",
            }
        )
        journey.append(
            {"step": "FAILED", "status": "FAILED", "finishedAt": now_iso(), "error": txn["lastError"], "latencyMs": 0}
        )
        await _persist_transaction(txn)
        await _move_to_dlq(txn)
        logger.error("orchestration FAILED correlationId=%s error=%s", correlation_id, txn["lastError"])
        return txn


# ---------------------------------------------------------------------------
# Routes
# ---------------------------------------------------------------------------
@api_router.get("/health")
async def health() -> Dict[str, Any]:
    return {"status": "UP", "service": "o2c-integration-hub", "time": now_iso()}


@api_router.post("/orders", status_code=202, dependencies=[Depends(require_api_key)])
async def create_order(
    payload: Dict[str, Any],
    request: Request,
    idempotency_key: Optional[str] = Header(default=None, alias="Idempotency-Key"),
    simulateCrm: Optional[str] = Query(default=None),
    simulateErp: Optional[str] = Query(default=None),
    simulateWarehouse: Optional[str] = Query(default=None),
) -> Dict[str, Any]:
    # Schema validation via pydantic — hand-crafted for clean error messages
    try:
        order = OrderRequest(**payload)
    except ValidationError as ve:
        return JSONResponse(
            status_code=400,
            content={"status": "VALIDATION_ERROR", "errors": ve.errors(include_url=False, include_context=False)},
        )

    # Idempotency check
    if idempotency_key:
        existing = await db.transactions.find_one(
            {"idempotencyKey": idempotency_key}, {"_id": 0}
        )
        if existing:
            return {"status": "DUPLICATE", "message": "Idempotent replay of previous transaction", "transaction": existing}

    sim_overrides = {"simulateCrm": simulateCrm, "simulateErp": simulateErp, "simulateWarehouse": simulateWarehouse}
    txn = await orchestrate_order(order, idempotency_key, sim_overrides)
    txn.pop("_id", None)
    return {"status": txn["status"], "correlationId": txn["correlationId"], "transaction": txn}


@api_router.get("/transactions", dependencies=[Depends(require_api_key)])
async def list_transactions(
    q: Optional[str] = Query(default=None),
    status_filter: Optional[str] = Query(default=None, alias="status"),
    limit: int = Query(default=100, le=500),
) -> List[Dict[str, Any]]:
    query: Dict[str, Any] = {}
    if status_filter:
        query["status"] = status_filter
    if q:
        query["$or"] = [
            {"correlationId": {"$regex": q, "$options": "i"}},
            {"transactionId": {"$regex": q, "$options": "i"}},
            {"originalPayload.customerId": {"$regex": q, "$options": "i"}},
            {"originalPayload.email": {"$regex": q, "$options": "i"}},
        ]
    cur = db.transactions.find(query, {"_id": 0}).sort("startedAt", -1).limit(limit)
    return await cur.to_list(length=limit)


@api_router.get("/transactions/{correlation_id}", dependencies=[Depends(require_api_key)])
async def get_transaction(correlation_id: str) -> Dict[str, Any]:
    doc = await db.transactions.find_one({"correlationId": correlation_id}, {"_id": 0})
    if not doc:
        raise HTTPException(status_code=404, detail="Transaction not found")
    return doc


@api_router.get("/metrics", dependencies=[Depends(require_api_key)])
async def metrics() -> Dict[str, Any]:
    pipeline = [{"$group": {"_id": "$status", "count": {"$sum": 1}, "avgLatency": {"$avg": "$totalLatencyMs"}}}]
    grouped = await db.transactions.aggregate(pipeline).to_list(length=100)
    stats = {g["_id"]: g for g in grouped}
    total = sum(g["count"] for g in grouped)
    success = stats.get("SUCCESS", {}).get("count", 0)
    failed = stats.get("FAILED", {}).get("count", 0)
    in_progress = stats.get("IN_PROGRESS", {}).get("count", 0)
    avg_latency = int(stats.get("SUCCESS", {}).get("avgLatency") or 0)

    # TPM — transactions started in the last 60s
    from datetime import timedelta
    one_min_ago = (datetime.now(timezone.utc) - timedelta(minutes=1)).isoformat()
    tpm = await db.transactions.count_documents({"startedAt": {"$gte": one_min_ago}})

    dlq_count = await db.dlq.count_documents({})

    # Retry count — sum of attempts>1 across all journey steps
    retry_pipeline = [
        {"$unwind": "$journey"},
        {"$match": {"journey.attempts": {"$gt": 1}}},
        {"$group": {"_id": None, "retries": {"$sum": {"$subtract": ["$journey.attempts", 1]}}}},
    ]
    retry_res = await db.transactions.aggregate(retry_pipeline).to_list(length=1)
    retry_count = retry_res[0]["retries"] if retry_res else 0

    return {
        "total": total,
        "success": success,
        "failed": failed,
        "inProgress": in_progress,
        "avgLatencyMs": avg_latency,
        "tpm": tpm,
        "retryCount": retry_count,
        "dlqCount": dlq_count,
    }


@api_router.get("/dlq", dependencies=[Depends(require_api_key)])
async def list_dlq() -> List[Dict[str, Any]]:
    cur = db.dlq.find({}, {"_id": 0}).sort("failedAt", -1).limit(200)
    return await cur.to_list(length=200)


@api_router.post("/dlq/{correlation_id}/replay", dependencies=[Depends(require_api_key)])
async def replay_dlq(correlation_id: str) -> Dict[str, Any]:
    dlq_doc = await db.dlq.find_one({"correlationId": correlation_id}, {"_id": 0})
    if not dlq_doc:
        raise HTTPException(status_code=404, detail="DLQ entry not found")

    try:
        order = OrderRequest(**dlq_doc["originalPayload"])
    except ValidationError as ve:
        raise HTTPException(status_code=400, detail=ve.errors(include_url=False))

    new_corr = f"corr-{uuid.uuid4().hex[:16]}"
    # Replay without sim overrides so the operator can rely on current sim config
    txn = await orchestrate_order(order, idempotency_key=None, sim_overrides={}, correlation_id=new_corr)
    if txn["status"] == "SUCCESS":
        await db.dlq.delete_one({"correlationId": correlation_id})
        await db.dlq_replays.insert_one(
            {"originalCorrelationId": correlation_id, "newCorrelationId": new_corr, "at": now_iso(), "result": "SUCCESS"}
        )
    else:
        await db.dlq_replays.insert_one(
            {"originalCorrelationId": correlation_id, "newCorrelationId": new_corr, "at": now_iso(), "result": "FAILED"}
        )
    txn.pop("_id", None)
    return {"status": txn["status"], "originalCorrelationId": correlation_id, "newCorrelationId": new_corr, "transaction": txn}


@api_router.get("/simulators", dependencies=[Depends(require_api_key)])
async def get_simulators() -> Dict[str, Any]:
    cfg = await _load_sim_config()
    cfg.pop("_key", None)
    return cfg


@api_router.put("/simulators", dependencies=[Depends(require_api_key)])
async def update_simulators(cfg: SimulatorConfig) -> Dict[str, Any]:
    await db.simulator_config.update_one({"_key": "global"}, {"$set": cfg.model_dump()}, upsert=True)
    return await get_simulators()


@api_router.get("/customers", dependencies=[Depends(require_api_key)])
async def list_customers() -> List[Dict[str, Any]]:
    return await db.crm_customers.find({}, {"_id": 0}).to_list(length=100)


@api_router.get("/openapi-info")
async def openapi_info() -> Dict[str, Any]:
    return {
        "openapiUrl": "/openapi.json",
        "swaggerUrl": "/docs",
        "redocUrl": "/redoc",
        "exampleRequest": {
            "method": "POST",
            "path": "/api/orders",
            "headers": {"x-api-key": "<API_KEY>", "Idempotency-Key": "<uuid optional>"},
            "body": {
                "customerId": "CUST-1001",
                "email": "john@example.com",
                "items": [{"sku": "LAPTOP-001", "quantity": 2, "price": 1200}],
                "shippingAddress": {"country": "US", "state": "TX"},
            },
            "queryParamsForFailureInjection": {"simulateErp": "500", "simulateWarehouse": "timeout"},
        },
    }


# ---------------------------------------------------------------------------
# App wiring
# ---------------------------------------------------------------------------
app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=os.environ.get("CORS_ORIGINS", "*").split(","),
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.exception_handler(Exception)
async def unhandled(_: Request, exc: Exception) -> JSONResponse:
    logger.exception("Unhandled exception: %s", exc)
    return JSONResponse(status_code=500, content={"status": "INTERNAL_ERROR", "error": str(exc)})
