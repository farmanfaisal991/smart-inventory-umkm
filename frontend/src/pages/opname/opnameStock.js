import { parseNumberInput } from "../../utils/format";

// Stok maksimal 2 angka desimal; dihitung dalam perseratus agar bebas galat float.
function toHundredths(value) {
  return Math.round(Number(value) * 100);
}

export function isSameStock(first, second) {
  return toHundredths(first) === toHundredths(second);
}

// Selisih isian stok fisik terhadap stok sistem, mis. "8" dan "10.00" -> -2.
// null jika stok fisik belum diisi atau bukan angka.
export function physicalDifference(systemStock, physicalText) {
  const physical = parseNumberInput(physicalText);

  if (physical === "" || physical === null) {
    return null;
  }

  return (toHundredths(physical) - toHundredths(systemStock)) / 100;
}
