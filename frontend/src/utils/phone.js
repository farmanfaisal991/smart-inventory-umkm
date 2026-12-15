// Tautan telepon: hanya angka dan tanda +, mis. "0812-3456-7890" menjadi "tel:081234567890".
export function telHref(phone) {
  return `tel:${phone.replace(/[^\d+]/g, "")}`;
}

// Tautan WhatsApp memakai format internasional mis.62812....
// Nomor yang ditulis dengan + dianggap sudah memakai kode negara.
export function whatsappHref(phone) {
  let digits = phone.replace(/\D/g, "");

  if (!phone.trim().startsWith("+")) {
    if (digits.startsWith("0")) {
      digits = `62${digits.slice(1)}`;
    } else if (!digits.startsWith("62")) {
      digits = `62${digits}`;
    }
  }

  return `https://wa.me/${digits}`;
}
