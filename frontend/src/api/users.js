import apiClient from "./client";

export const USERS_QUERY_KEY = ["users"];

// Respons: { data } berisi semua anggota toko (tanpa pagination).
export async function fetchUsers(signal) {
  const response = await apiClient.get("/users", { signal });
  return response.data.data;
}

// Respons: { message, data }. Membuat akun baru beserta keanggotaannya di toko ini.
export async function createUser(payload) {
  const response = await apiClient.post("/users", payload);
  return response.data;
}

// Respons: { message, data }. Kolom yang tidak dikirim tidak berubah.
export async function updateUser(id, payload) {
  const response = await apiClient.put(`/users/${id}`, payload);
  return response.data;
}
