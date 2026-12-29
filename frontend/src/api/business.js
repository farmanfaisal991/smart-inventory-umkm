import apiClient from "./client";

export const BUSINESS_QUERY_KEY = ["business"];

export async function fetchBusiness(signal) {
  const response = await apiClient.get("/business", { signal });
  return response.data.data;
}

// Respons: { message, data } dengan data = toko setelah disimpan.
export async function updateBusiness(payload) {
  const response = await apiClient.put("/business", payload);
  return response.data;
}

export async function uploadBusinessLogo(file) {
  const formData = new FormData();
  formData.append("logo", file);

  const response = await apiClient.post("/business/logo", formData);
  return response.data;
}

export async function deleteBusinessLogo() {
  const response = await apiClient.delete("/business/logo");
  return response.data;
}
