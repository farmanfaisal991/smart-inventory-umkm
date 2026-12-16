import apiClient from "./client";

export const STOCK_REASONS_QUERY_KEY = ["stock-reasons"];

export async function fetchStockReasons(signal) {
  const response = await apiClient.get("/stock-reasons", {
    signal,
  });

  return response.data.data;
}

export async function createStockMovement(payload) {
  const response = await apiClient.post("/stock-movements", payload);
  return response.data;
}
