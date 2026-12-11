import apiClient from "./client";

export const PRODUCTS_QUERY_KEY = ["products"];

//Hasil berupa {data ,links ,meta } karena daftar produk memakai pagination

export async function fetchProducts(params, signal) {
  const response = await apiClient.get("/products", { params, signal });
  return response.data;
}
