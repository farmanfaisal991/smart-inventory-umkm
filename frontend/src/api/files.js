import apiClient from "./client";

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

// Mengunduh file dari API (mis. ekspor laporan, template impor). Hasil: { blob, filename },
// dengan nama file dari header Content-Disposition.
export async function downloadApiFile(path, params, fallbackName) {
  try {
    const response = await apiClient.get(path, {
      params,
      responseType: "blob",
      timeout: 60000,
    });
    const disposition = response.headers["content-disposition"] ?? "";
    const match = disposition.match(/filename="?([^";]+)"?/);

    return { blob: response.data, filename: match?.[1] ?? fallbackName };
  } catch (error) {
    throw await readBlobError(error);
  }
}
