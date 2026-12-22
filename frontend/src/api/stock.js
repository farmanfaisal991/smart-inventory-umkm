import apiClient from "./client";

export const STOCK_REASONS_QUERY_KEY = ["stock-reasons"];

export async function fetchStockReasons(signal) {
  const response = await apiClient.get("/stock-reasons", {
    signal,
  });

  return response.data.data;
}

export async function createStockMovement(payload) {
  const response = await apiClient.post("/stock-movements", payload);
  return response.data;
}

// Dipakai halaman Riwayat Stok dan riwayat di detail produk.
export const STOCK_MOVEMENTS_QUERY_KEY = ["stock-movements"];

export function stockMovementListKey(params) {
  return [...STOCK_MOVEMENTS_QUERY_KEY, "list", params];
}

// Respons: { data, links, meta }. Staff hanya menerima transaksi yang ia catat.
export async function fetchStockMovements(params, signal) {
  const response = await apiClient.get("/stock-movements", { params, signal });
  return response.data;
}

// Respons: { message, data } dengan data = baris pembalikan.
// 409 jika sudah dibatalkan; 422 jika stok akan minus atau produk diarsipkan.
export async function reverseStockMovement(id, notes) {
  const response = await apiClient.post(`/stock-movements/${id}/reverse`, {
    notes,
  });
  return response.data;
}
