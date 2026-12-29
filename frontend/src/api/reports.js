import apiClient from "./client";

export const REPORTS_QUERY_KEY = ["reports"];

export function reportKey(type, params) {
  return [...REPORTS_QUERY_KEY, type, params];
}

// Respons: { data, meta, title, columns, summary, filters }.
export async function fetchReport(type, params, signal) {
  const response = await apiClient.get(`/reports/${type}`, { params, signal });
  return response.data;
}

// Error dari permintaan blob juga berupa Blob; isinya dibaca agar pesan backend tetap tampil.
async function readBlobError(error) {
  const data = error.response?.data;

  if (data instanceof Blob) {
    try {
      error.response.data = JSON.parse(await data.text());
    } catch {
      error.response.data = {};
    }
  }

  return error;
}

// CSV berisi semua baris sesuai filter. Nama file dari header Content-Disposition.
export async function downloadReport(type, params) {
  try {
    const response = await apiClient.get(`/reports/${type}/export`, {
      params,
      responseType: "blob",
      timeout: 60000,
    });
    const disposition = response.headers["content-disposition"] ?? "";
    const match = disposition.match(/filename="?([^";]+)"?/);

    return {
      blob: response.data,
      filename: match?.[1] ?? `laporan-${type}.csv`,
    };
  } catch (error) {
    throw await readBlobError(error);
  }
}
