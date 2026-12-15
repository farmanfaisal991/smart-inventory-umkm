import apiClient from "./client";

export const SUPPLIERS_QUERY_KEY = ["suppliers"];

export const SUPPLIER_LISTS_QUERY_KEY = [...SUPPLIERS_QUERY_KEY, "list"];

export function supplierListKey(params) {
  return [...SUPPLIER_LISTS_QUERY_KEY, params];
}

export async function fetchSuppliers(params, signal) {
  const response = await apiClient.get("/suppliers", { params, signal });
  return response.data;
}

export async function restoreSupplier(id) {
  const response = await apiClient.post(`/suppliers/${id}/restore`);
  return response.data;
}
