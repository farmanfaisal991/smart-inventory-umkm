import apiClient from "./client";

export const ACTIVITY_LOGS_QUERY_KEY = ["activity-logs"];

export function activityLogListKey(params) {
  return [...ACTIVITY_LOGS_QUERY_KEY, params];
}

// Respons: { data, links, meta } (pagination), terbaru lebih dulu.
export async function fetchActivityLogs(params, signal) {
  const response = await apiClient.get("/activity-logs", { params, signal });
  return response.data;
}
