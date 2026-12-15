import apiClient from "./client";

export const SUPPLIERS_QUERY_KEY = ["suppliers"];

export const SUPPLIER_LISTS_QUERY_KEY = [...SUPPLIERS_QUERY_KEY, "list"];

export function supplierListKey(params) {
  return [...SUPPLIER_LISTS_QUERY_KEY, params];
}

export function supplierDetailKey(id) {
  return [...SUPPLIERS_QUERY_KEY, "detail", String(id)];
}

export async function fetchSuppliers(params, signal) {
  const response = await apiClient.get("/suppliers", { params, signal });
  return response.data;
}

export async function fetchSupplier(id, signal) {
  const response = await apiClient.get(`/suppliers/${id}`, { signal });
  return response.data.data;
}

export async function archiveSupplier(id) {
  const response = await apiClient.delete(`/suppliers/${id}`);
  return response.data;
}

export async function restoreSupplier(id) {
  const response = await apiClient.post(`/suppliers/${id}/restore`);
  return response.data;
}

export async function createSupplier(payload) {
  const response = await apiClient.post("/suppliers", payload);
  return response.data;
}

export async function updateSupplier(id, payload) {
  const response = await apiClient.put(`/suppliers/${id}`, payload);
  return response.data;
}
