import apiClient from "./client";

export async function loginRequest(credentials) {
  const response = await apiClient.post("/auth/login", credentials);
  return response.data.data;
}

export async function registerRequest(payload) {
  const response = await apiClient.post("/auth/register", payload);
  return response.data.data;
}
