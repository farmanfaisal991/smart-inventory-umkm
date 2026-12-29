// Menyimpan file hasil unduhan API (Blob) ke perangkat pengguna.
export function saveFile(blob, filename) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");

  link.href = url;
  link.download = filename;
  document.body.append(link);
  link.click();
  link.remove();

  // Ditunda agar browser sempat memulai unduhan sebelum alamat Blob dilepas.
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
