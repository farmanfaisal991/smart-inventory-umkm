import apiClient from "./client";

// Awalan cache semua data penjualan (daftar dan detail).
export const SALES_QUERY_KEY = ["sales"];

export const SALE_LISTS_QUERY_KEY = [...SALES_QUERY_KEY, "list"];

export function saleListKey(params) {
  return [...SALE_LISTS_QUERY_KEY, params];
}

export function saleDetailKey(id) {
  return [...SALES_QUERY_KEY, "detail", String(id)];
}

// Respons: { data, links, meta } (pagination). Tanpa izin sales.view_all (staff), backend
// hanya mengirim nota yang dicatat pengguna itu sendiri.
export async function fetchSales(params, signal) {
  const response = await apiClient.get("/sales", { params, signal });
  return response.data;
}

// Respons: satu nota beserta barang. 404 jika nota milik toko lain atau, untuk staff,
// dicatat pengguna lain.
export async function fetchSale(id, signal) {
  const response = await apiClient.get(`/sales/${id}`, { signal });
  return response.data.data;
}

// Respons: { message, data }. 201 jika nota baru dibuat; 200 jika idempotency_key sudah
// pernah dipakai (nota lama dikembalikan tanpa mengurangi stok lagi).
export async function createSale(payload) {
  const response = await apiClient.post("/sales", payload);
  return response.data;
}

// Respons: { message, data }. 409 jika nota sudah dibatalkan; 422 jika ada produk di nota
// yang sudah diarsipkan.
export async function cancelSale(id, reason) {
  const response = await apiClient.post(`/sales/${id}/cancel`, { reason });
  return response.data;
}
