import { formatCurrency, parseNumberInput } from "./format";

// Uang dihitung dalam sen sebagai BigInt (bilangan bulat tanpa batas presisi) agar subtotal
// dan total di layar sama persis dengan hitungan backend (BigDecimal, pembulatan HalfUp).

// "2.5" -> 250n. Masukan: hasil parseNumberInput (maksimal 2 angka desimal).
function toCents(value) {
  const [integer, decimals = ""] = value.split(".");
  return BigInt(integer + decimals.padEnd(2, "0"));
}

// Subtotal satu baris dari teks isian, mis. "2,5" × "15.500" -> 3875000n (Rp 38.750).
// null jika jumlah atau harga kosong atau bukan angka. Setengah sen dibulatkan ke atas.
export function lineTotalCents(quantityText, unitPriceText) {
  const quantity = parseNumberInput(quantityText);
  const unitPrice = parseNumberInput(unitPriceText);

  if (!quantity || !unitPrice) {
    return null;
  }

  return (toCents(quantity) * toCents(unitPrice) + 50n) / 100n;
}

// 73875000n -> "Rp 738.750".
export function formatCents(cents) {
  const digits = cents.toString().padStart(3, "0");
  return formatCurrency(`${digits.slice(0, -2)}.${digits.slice(-2)}`);
}
