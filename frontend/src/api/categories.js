 import apiClient from "./client";

// Label cache TanStack Query untuk daftar kategori.
export const CATEGORIES_QUERY_KEY = ["categories"];

export async function fetchCategories(signal) {
  const response = await apiClient.get("/categories", { signal });
  return response.data.data;
}

export async function createCategory(payload) {
  const response = await apiClient.post("/categories", payload);
  return response.data;
}

export async function updateCategory(id, payload) {
  const response = await apiClient.put(`/categories/${id}`, payload);
  return response.data;
}

export async function deleteCategory(id) {
  const response = await apiClient.delete(`/categories/${id}`);
  return response.data;
}
