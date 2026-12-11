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
