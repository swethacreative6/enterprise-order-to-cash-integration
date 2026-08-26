import axios from "axios";

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
export const API = `${BACKEND_URL}/api`;
export const API_KEY = process.env.REACT_APP_API_KEY;

export const http = axios.create({
  baseURL: API,
  headers: { "x-api-key": API_KEY, "Content-Type": "application/json" },
});

export const api = {
  submitOrder: (payload, { idempotencyKey, sim } = {}) => {
    const params = new URLSearchParams();
    if (sim?.simulateCrm) params.set("simulateCrm", sim.simulateCrm);
    if (sim?.simulateErp) params.set("simulateErp", sim.simulateErp);
    if (sim?.simulateWarehouse) params.set("simulateWarehouse", sim.simulateWarehouse);
    const qs = params.toString();
    return http.post(`/orders${qs ? `?${qs}` : ""}`, payload, {
      headers: idempotencyKey ? { "Idempotency-Key": idempotencyKey } : {},
    });
  },
  listTransactions: (q) => http.get(`/transactions${q ? `?q=${encodeURIComponent(q)}` : ""}`),
  getTransaction: (id) => http.get(`/transactions/${id}`),
  metrics: () => http.get(`/metrics`),
  dlq: () => http.get(`/dlq`),
  replay: (id) => http.post(`/dlq/${id}/replay`),
  simulators: () => http.get(`/simulators`),
  updateSimulators: (cfg) => http.put(`/simulators`, cfg),
  customers: () => http.get(`/customers`),
};
