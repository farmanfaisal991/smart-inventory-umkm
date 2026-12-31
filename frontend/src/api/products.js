import apiClient from "./client";
import { downloadApiFile } from "./files";

// Awalan label cache semua data produk. Menyegarkan awalan ini
// (invalidateQueries) ikut menyegarkan daftar dan detail produk.
export const PRODUCTS_QUERY_KEY = ["products"];

// Awalan label cache semua daftar produk (tanpa detail).
export const PRODUCT_LISTS_QUERY_KEY = [...PRODUCTS_QUERY_KEY, "list"];

// Label cache daftar produk untuk satu kombinasi filter dan halaman.
export function productListKey(params) {
  return [...PRODUCT_LISTS_QUERY_KEY, params];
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

// Produk aktif dengan SKU yang sama persis (hasil scan barcode); null jika tidak ada.
export async function findActiveProductBySku(sku) {
  const response = await apiClient.get("/products", {
    params: { status: "active", sku, per_page: 1 },
  });
  return response.data.data[0] ?? null;
}

// Hasil berupa { message, data } dengan data = produk yang baru dibuat.
export async function createProduct(payload) {
  const response = await apiClient.post("/products", payload);
  return response.data;
}

// Template Excel untuk impor produk. Hasil: { blob, filename }.
export function downloadImportTemplate() {
  return downloadApiFile(
    "/products/import/template",
    {},
    "template-impor-produk.xlsx",
  );
}

// file: .xlsx atau .csv. Hasil berupa { message, data: { imported, categories_created } }.
// Jika ada baris yang salah (422), daftar kesalahannya ada di errors.file dan tidak ada
// produk yang disimpan.
export async function importProducts(file) {
  const formData = new FormData();
  formData.append("file", file);

  const response = await apiClient.post("/products/import", formData, {
    timeout: 60000,
  });
  return response.data;
}

// Hasil berupa { message, data } dengan data = produk setelah diubah.
export async function updateProduct(id, payload) {
  const response = await apiClient.put(`/products/${id}`, payload);
  return response.data;
}

// Hasil berupa { message }. Ditolak (422) jika produk masih memiliki stok.
export async function archiveProduct(id) {
  const response = await apiClient.delete(`/products/${id}`);
  return response.data;
}

// Hasil berupa { message, data } dengan data = produk yang dipulihkan.
export async function restoreProduct(id) {
  const response = await apiClient.post(`/products/${id}/restore`);
  return response.data;
}

// Hasil berupa { message, data } dengan data = produk dengan gambar barunya.
export async function uploadProductImage(id, file) {
  const formData = new FormData();
  formData.append("image", file);

  const response = await apiClient.post(`/products/${id}/image`, formData);
  return response.data;
}

// Hasil berupa { message, data } dengan data = produk tanpa gambar.
export async function deleteProductImage(id) {
  const response = await apiClient.delete(`/products/${id}/image`);
  return response.data;
}
