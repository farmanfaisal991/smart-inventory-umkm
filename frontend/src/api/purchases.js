import apiClient from "./client";

// Awalan cache semua data pembelian (daftar dan detail).
export const PURCHASES_QUERY_KEY = ["purchases"];

export const PURCHASE_LISTS_QUERY_KEY = [...PURCHASES_QUERY_KEY, "list"];

export function purchaseListKey(params) {
  return [...PURCHASE_LISTS_QUERY_KEY, params];
}

export function purchaseDetailKey(id) {
  return [...PURCHASES_QUERY_KEY, "detail", String(id)];
}

// Respons: { data, links, meta } (pagination).
export async function fetchPurchases(params, signal) {
  const response = await apiClient.get("/purchase-orders", { params, signal });
  return response.data;
}

// Respons: satu pembelian beserta barang dan jejak pengguna.
export async function fetchPurchase(id, signal) {
  const response = await apiClient.get(`/purchase-orders/${id}`, { signal });
  return response.data.data;
}

// Respons: { message, data }. 201 jika baru dibuat; 200 jika idempotency_key sudah pernah
// dipakai (pembelian lama dikembalikan tanpa dibuat ulang).
export async function createPurchase(payload) {
  const response = await apiClient.post("/purchase-orders", payload);
  return response.data;
}

// Respons: { message, data }. Khusus draft (409 jika status sudah berubah); daftar barang
// diganti seluruhnya dengan yang dikirim.
export async function updatePurchase(id, payload) {
  const response = await apiClient.put(`/purchase-orders/${id}`, payload);
  return response.data;
}

// Respons: { message, data }. 409 jika status sudah bukan draft.
export async function completePurchase(id) {
  const response = await apiClient.post(`/purchase-orders/${id}/complete`);
  return response.data;
}

// Respons: { message, data }. reason wajib untuk pembelian yang sudah selesai.
export async function cancelPurchase(id, reason) {
  const response = await apiClient.post(`/purchase-orders/${id}/cancel`, {
    reason,
  });
  return response.data;
}
