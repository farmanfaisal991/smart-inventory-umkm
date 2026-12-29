import apiClient from "./client";

// Awalan cache semua data opname (daftar dan detail).
export const OPNAMES_QUERY_KEY = ["stock-opnames"];

export const OPNAME_LISTS_QUERY_KEY = [...OPNAMES_QUERY_KEY, "list"];

export function opnameListKey(params) {
  return [...OPNAME_LISTS_QUERY_KEY, params];
}

export function opnameDetailKey(id) {
  return [...OPNAMES_QUERY_KEY, "detail", String(id)];
}

// Respons: { data, links, meta } (pagination).
export async function fetchOpnames(params, signal) {
  const response = await apiClient.get("/stock-opnames", { params, signal });
  return response.data;
}

// Respons: satu opname beserta produk yang dihitung.
export async function fetchOpname(id, signal) {
  const response = await apiClient.get(`/stock-opnames/${id}`, { signal });
  return response.data.data;
}

// Respons: { message, data }. complete=true langsung menyesuaikan stok;
// 409 jika stok produk berubah sejak dihitung (tidak ada yang tersimpan).
export async function createOpname(payload) {
  const response = await apiClient.post("/stock-opnames", payload);
  return response.data;
}

// Respons: { message, data }. Khusus draft; daftar produk diganti seluruhnya.
export async function updateOpname(id, payload) {
  const response = await apiClient.put(`/stock-opnames/${id}`, payload);
  return response.data;
}

// Respons: { message, data }. 409 jika sudah selesai atau stok berubah sejak dihitung.
export async function completeOpname(id) {
  const response = await apiClient.post(`/stock-opnames/${id}/complete`);
  return response.data;
}

// Respons: { message }. Khusus draft.
export async function deleteOpname(id) {
  const response = await apiClient.delete(`/stock-opnames/${id}`);
  return response.data;
}
