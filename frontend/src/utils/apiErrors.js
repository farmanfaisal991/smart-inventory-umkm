//pesan dari respons Axios.
export function getErrorMessage(error) {
  if (!error.response) {
    // error.request ada = permintaan terkirim tapi tidak ada jawaban.
    return error.request
      ? "Tidak dapat terhubung ke server. Periksa koneksi Anda."
      : "Terjadi kesalahan pada aplikasi. Silakan muat ulang halaman.";
  }

  return (
    error.response.data?.message ?? "Terjadi kesalahan. Silakan coba lagi."
  );
}

//Error per kolom dari respons validasi 422
export function getFieldErrors(error) {
  const errors = error.response?.data?.errors ?? {};

  return Object.fromEntries(
    Object.entries(errors).map(([field, message]) => [field, message[0]]),
  );
}
