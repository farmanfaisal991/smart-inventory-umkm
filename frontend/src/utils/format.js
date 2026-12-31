//format angka unutk tampilan bahasa indonesia
const currencyFormatter = new Intl.NumberFormat("id-ID", {
  style: "currency",
  currency: "IDR",
  minimumFractionDigits: 0,
  maximumFractionDigits: 2,
});

const quantityFormatter = new Intl.NumberFormat("id-ID", {
  maximumFractionDigits: 2,
});

// "68000.00" -> "Rp 68.000"; kosong -> "-".
export function formatCurrency(value) {
  if (value === null || value === undefined) {
    return "-";
  }
  return currencyFormatter.format(Number(value));
}

// "12.50" -> "12,5"; "1250.00" -> "1.250".
export function formatQuantity(value) {
  return quantityFormatter.format(Number(value));
}

// Titik/koma yang diikuti tepat 3 angka dianggap pemisah ribuan karena desimal maksimal 2 angka.

export function parseNumberInput(text) {
  const cleaned = text.replace(/rp|\s/gi, "").replace(/[.,]$/, "");

  if (cleaned === "") {
    return "";
  }

  if (!/^\d+([.,]\d+)*$/.test(cleaned)) {
    return null;
  }

  const groups = cleaned.split(/[.,]/);
  const decimals =
    groups.length > 1 && groups.at(-1).length <= 2 ? groups.pop() : "";
  const [first, ...thousands] = groups;
  const validThousands =
    thousands.length === 0 ||
    (first.length <= 3 &&
      !first.startsWith("0") &&
      thousands.every((group) => group.length === 3));

  if (!validThousands) {
    return null;
  }

  const integer = groups.join("");
  return decimals ? `${integer}.${decimals}` : integer;
}

// Jumlah di kolom isian ditambah 1, mis. saat barang yang sama di-scan lagi.
// "2,5" -> "3,5"; kosong atau bukan angka -> "1".
export function incrementQuantity(text) {
  const current = Number(parseNumberInput(text) || 0);
  return formatQuantity(current + 1);
}
