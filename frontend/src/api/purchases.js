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
