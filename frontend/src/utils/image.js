const ALLOWED_TYPES = ["image/jpeg", "image/png", "image/webp"];
// Sisi terpanjang gambar setelah dikecilkan (piksel) dan kualitas JPEG (0-1).

const MAX_SIDE = 1200;
const JPEG_QUALITY = 0.85;

async function loadImage(file) {
  const url = URL.createObjectURL(file);
  const image = new Image();
  image.src = url;

  try {
    await image.decode();
    return image;
  } catch {
    throw new Error("Gambar tidak dapat dibaca. Coba pilih gambar lain.");
  } finally {
    URL.revokeObjectURL(url);
  }
}

// foto di browser dikecilka sebelum diunggah dan menyimpannya ulang sebagai JPEG.
export async function resizeImage(file) {
  if (!ALLOWED_TYPES.includes(file.type)) {
    throw new Error("Pilih gambar berformat JPG, PNG, atau WebP.");
  }

  const image = await loadImage(file);
  const scale = Math.min(
    1,
    MAX_SIDE / Math.max(image.naturalWidth, image.naturalHeight),
  );

  const canvas = document.createElement("canvas");
  canvas.width = Math.round(image.naturalWidth * scale);
  canvas.height = Math.round(image.naturalHeight * scale);

  const context = canvas.getContext("2d");
  // Latar putih agar bagian transparan pada PNG tidak berubah hitam di JPEG.
  context.fillStyle = "#ffffff";
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.drawImage(image, 0, 0, canvas.width, canvas.height);

  const blob = await new Promise((resolve) =>
    canvas.toBlob(resolve, "image/jpeg", JPEG_QUALITY),
  );

  if (!blob) {
    throw new Error("Gambar tidak dapat diproses. Coba pilih gambar lain.");
  }

  const name = file.name.replace(/\.[^.]+$/, "") + ".jpg";
  return new File([blob], name, { type: "image/jpeg" });
}
