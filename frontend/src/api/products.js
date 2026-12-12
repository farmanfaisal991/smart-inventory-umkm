import apiClient from "./client";

// Awalan label cache semua data produk. Menyegarkan awalan ini
// (invalidateQueries) ikut menyegarkan daftar dan detail produk.
export const PRODUCTS_QUERY_KEY = ["products"];

// Label cache daftar produk untuk satu kombinasi filter dan halaman.
export function productListKey(params) {
  return [...PRODUCTS_QUERY_KEY, "list", params];
}

// Label cache detail satu produk.
export function productDetailKey(id) {
  return [...PRODUCTS_QUERY_KEY, "detail", String(id)];
}

// Hasil berupa { data, links, meta } karena daftar produk memakai pagination.
export async function fetchProducts(params, signal) {
  const response = await apiClient.get("/products", { params, signal });
  return response.data;
}

// Hasil berupa satu objek produk.
export async function fetchProduct(id, signal) {
  const response = await apiClient.get(`/products/${id}`, { signal });
  return response.data.data;
}

// Hasil berupa { message, data } dengan data = produk yang baru dibuat.
export async function createProduct(payload) {
  const response = await apiClient.post("/products", payload);
  return response.data;
}

// Hasil berupa { message, data } dengan data = produk setelah diubah.
export async function updateProduct(id, payload) {
  const response = await apiClient.put(`/products/${id}`, payload);
  return response.data;
}
