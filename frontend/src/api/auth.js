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

// Respons: { message, data } dengan data = pengguna setelah disimpan.
export async function updateProfile(payload) {
  const response = await apiClient.put("/auth/profile", payload);
  return response.data;
}

// Respons: { message }. Sesi di perangkat lain ditutup; sesi ini tetap berlaku.
export async function changePassword(payload) {
  const response = await apiClient.put("/auth/password", payload);
  return response.data;
}

// Respons: { message }. Jawabannya sama walaupun email tidak terdaftar.
export async function forgotPassword(email) {
  const response = await apiClient.post("/auth/forgot-password", { email });
  return response.data;
}

// payload: { token, email, password, password_confirmation }. Respons: { message }.
// Semua sesi login akun tersebut ditutup setelah password diganti.
export async function resetPassword(payload) {
  const response = await apiClient.post("/auth/reset-password", payload);
  return response.data;
}
