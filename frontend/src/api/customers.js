import apiClient from "./client";

// Awalan cache semua data pelanggan (daftar, detail, dan buku kasbon).
export const CUSTOMERS_QUERY_KEY = ["customers"];

export const CUSTOMER_LISTS_QUERY_KEY = [...CUSTOMERS_QUERY_KEY, "list"];

export function customerListKey(params) {
  return [...CUSTOMER_LISTS_QUERY_KEY, params];
}

export function customerDetailKey(id) {
  return [...CUSTOMERS_QUERY_KEY, "detail", String(id)];
}

export function customerLedgerKey(id) {
  return [...CUSTOMERS_QUERY_KEY, "ledger", String(id)];
}

// Respons: { data, links, meta, summary } dengan summary = { total_outstanding, customer_count }.
// Setiap pelanggan membawa balance (sisa kasbon), kasbon_total, dan paid_total.
export async function fetchCustomers(params, signal) {
  const response = await apiClient.get("/customers", { params, signal });
  return response.data;
}

export async function fetchCustomer(id, signal) {
  const response = await apiClient.get(`/customers/${id}`, { signal });
  return response.data.data;
}

// Respons: { data, meta } dengan data = nota kasbon dan pembayaran, terbaru lebih dulu,
// masing-masing membawa balance_after (sisa kasbon setelah baris itu).
export async function fetchCustomerLedger(id, signal) {
  const response = await apiClient.get(`/customers/${id}/ledger`, { signal });
  return response.data;
}

export async function createCustomer(payload) {
  const response = await apiClient.post("/customers", payload);
  return response.data;
}

export async function updateCustomer(id, payload) {
  const response = await apiClient.put(`/customers/${id}`, payload);
  return response.data;
}

// Ditolak (422) jika pelanggan masih punya sisa kasbon.
export async function archiveCustomer(id) {
  const response = await apiClient.delete(`/customers/${id}`);
  return response.data;
}

export async function restoreCustomer(id) {
  const response = await apiClient.post(`/customers/${id}/restore`);
  return response.data;
}

// payload: { amount, payment_date, notes, idempotency_key }.
// Respons: { message, data: { payment, customer } }; 422 jika melebihi sisa kasbon.
export async function recordPayment(customerId, payload) {
  const response = await apiClient.post(
    `/customers/${customerId}/payments`,
    payload,
  );
  return response.data;
}

export async function cancelPayment(paymentId, reason) {
  const response = await apiClient.post(
    `/customer-payments/${paymentId}/cancel`,
    { reason },
  );
  return response.data;
}
