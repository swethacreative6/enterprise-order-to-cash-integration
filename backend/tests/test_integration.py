"""Minimal pytest integration tests for the O2C Integration Hub."""
import os
import uuid

import pytest
import requests
from dotenv import load_dotenv
from pathlib import Path

load_dotenv(Path(__file__).parent.parent / ".env")

BACKEND = os.environ.get("TEST_BACKEND_URL", "http://localhost:8001")
API = f"{BACKEND}/api"
API_KEY = os.environ["API_KEY"]
H = {"x-api-key": API_KEY, "Content-Type": "application/json"}


def _order(cust="CUST-1001", email="john@example.com"):
    return {
        "customerId": cust,
        "email": email,
        "items": [{"sku": "LAPTOP-001", "quantity": 2, "price": 1200}],
        "shippingAddress": {"country": "US", "state": "TX"},
    }


def test_health_no_auth():
    r = requests.get(f"{API}/health", timeout=5)
    assert r.status_code == 200
    assert r.json()["status"] == "UP"


def test_orders_require_api_key():
    r = requests.post(f"{API}/orders", json=_order(), timeout=10)
    assert r.status_code == 401


def test_successful_transaction():
    r = requests.post(f"{API}/orders", json=_order(), headers=H, timeout=20)
    assert r.status_code == 202, r.text
    body = r.json()
    assert body["status"] == "SUCCESS"
    assert body["transaction"]["erpOrderId"].startswith("ERP-")
    assert body["transaction"]["fulfillmentId"].startswith("WH-")


def test_validation_failure():
    bad = {"customerId": "", "email": "not-an-email", "items": [], "shippingAddress": {"country": "US", "state": "TX"}}
    r = requests.post(f"{API}/orders", json=bad, headers=H, timeout=10)
    assert r.status_code == 400
    assert r.json()["status"] == "VALIDATION_ERROR"


def test_duplicate_idempotency():
    key = f"idem-{uuid.uuid4().hex}"
    h = {**H, "Idempotency-Key": key}
    r1 = requests.post(f"{API}/orders", json=_order(), headers=h, timeout=20)
    r2 = requests.post(f"{API}/orders", json=_order(), headers=h, timeout=20)
    assert r1.status_code == 202 and r2.status_code == 202
    assert r2.json()["status"] == "DUPLICATE"


def test_erp_failure_goes_to_dlq_then_replay():
    # Force ERP 500 to exhaust retries and land in DLQ
    r = requests.post(f"{API}/orders?simulateErp=500", json=_order(), headers=H, timeout=30)
    assert r.status_code == 202
    body = r.json()
    assert body["status"] == "FAILED"
    corr = body["correlationId"]

    # DLQ has it
    dlq = requests.get(f"{API}/dlq", headers=H, timeout=10).json()
    assert any(item["correlationId"] == corr for item in dlq)

    # Replay — no failure override now => should SUCCESS
    replay = requests.post(f"{API}/dlq/{corr}/replay", headers=H, timeout=30)
    assert replay.status_code == 200
    assert replay.json()["status"] == "SUCCESS"


def test_warehouse_timeout_retry_and_metrics():
    r = requests.post(f"{API}/orders?simulateWarehouse=429", json=_order(), headers=H, timeout=30)
    assert r.status_code == 202
    # 429 is retriable => exhausts retries => FAILED
    assert r.json()["status"] == "FAILED"

    m = requests.get(f"{API}/metrics", headers=H, timeout=10).json()
    assert m["total"] > 0
    assert m["retryCount"] > 0


def test_simulator_config_toggle():
    r = requests.put(
        f"{API}/simulators",
        headers=H,
        json={"erp_fail_mode": "500", "warehouse_fail_mode": None, "crm_fail_mode": None},
        timeout=10,
    )
    assert r.status_code == 200
    assert r.json()["erp_fail_mode"] == "500"

    order_r = requests.post(f"{API}/orders", json=_order(), headers=H, timeout=30)
    assert order_r.json()["status"] == "FAILED"

    # Reset
    requests.put(f"{API}/simulators", headers=H, json={"erp_fail_mode": None, "warehouse_fail_mode": None, "crm_fail_mode": None}, timeout=10)
