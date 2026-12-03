//pesan dari respons Axios.
export function getErrorMesaage(error) {
  if (!error.response) {
    return "Tidak dapat terhubung ke server . Periksa koneksi Anda.";
  }

  return (
    error.response.data?.message ?? 
    "Terjadi kesalahan. Silakan coba lagi"
    );
}

//Error per kolom dari respons validasi 422
export function getFieldErrors(error) {
  const errors = error.response?.data?.errors ?? {};

  return Object.fromEntries(
    Object.entries(errors).map(([field, message]) => [
        field, 
        message[0],
    ]),
  );
}
