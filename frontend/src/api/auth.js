import apiClient from "./client";

export async function loginRequest(credentials) {
  const response = await apiClient.post("/auth/login", credentials);
  return response.data.data;
}

export async function registerRequest(payload) {
  const response = await apiClient.post("/auth/register", payload);
  return response.data.data;
}

export async function logoutRequest() {
  await apiClient.post("/auth/logout");
}

export async function fetchCurrentUser(signal) {
  const response = await apiClient.get("/auth/me", { signal });
  return response.data.data;
}

