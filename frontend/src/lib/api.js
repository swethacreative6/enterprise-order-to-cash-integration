import axios from "axios";
import { toast } from "sonner";

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
export const API = `${BACKEND_URL}/api`;
export const API_KEY = process.env.REACT_APP_API_KEY;

export const http = axios.create({
  baseURL: API,
  headers: { "Content-Type": "application/json" },
});

// Attach x-api-key on every request from env — never hard-coded.
http.interceptors.request.use((cfg) => {
  if (API_KEY) {
    cfg.headers["x-api-key"] = API_KEY;
  }
  return cfg;
});

let notified401 = false;
http.interceptors.response.use(
  (res) => res,
  (err) => {
    const status = err?.response?.status;
    if (status === 401) {
      if (!notified401) {
        notified401 = true;
        toast.error("Unauthorized (401) — API key missing or invalid. Check REACT_APP_API_KEY.");
        setTimeout(() => (notified401 = false), 5000);
      }
    } else if (status && status >= 500) {
      toast.error(`Server error ${status}`);
    } else if (err?.message === "Network Error") {
      toast.error("Network error — backend unreachable");
    }
    return Promise.reject(err);
  }
);

// Silent GET helper for background polls — never bubbles rejections to React.
const safeGet = (path, fallback) =>
  http.get(path).catch(() => ({ data: fallback }));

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
  listTransactions: (q) => safeGet(`/transactions${q ? `?q=${encodeURIComponent(q)}` : ""}`, []),
  getTransaction: (id) => safeGet(`/transactions/${id}`, null),
  metrics: () => safeGet(`/metrics`, {}),
  dlq: () => safeGet(`/dlq`, []),
  replay: (id) => http.post(`/dlq/${id}/replay`),
  simulators: () => safeGet(`/simulators`, { crm_fail_mode: null, erp_fail_mode: null, warehouse_fail_mode: null }),
  updateSimulators: (cfg) => http.put(`/simulators`, cfg),
  customers: () => safeGet(`/customers`, []),
};
