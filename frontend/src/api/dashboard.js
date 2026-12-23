import apiClient from "./client";

export const DASHBOARD_QUERY_KEY = ["dashboard"];

//respone :{data}.bagian yang tidak diizinkan unutk role pengguna tidak dikirim ke backend
export async function fetchDashboard(signal) {
  const respone = await apiClient.get("/dashboard", { signal });
  return respone.data.data;
}
