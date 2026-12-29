import apiClient from "./client";

export const DASHBOARD_QUERY_KEY = ["dashboard"];

// Respons: { data }. Bagian yang tidak diizinkan untuk role pengguna tidak dikirim backend.
export async function fetchDashboard(signal) {
  const response = await apiClient.get("/dashboard", { signal });
  return response.data.data;
}
