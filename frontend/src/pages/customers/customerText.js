import { formatCurrency } from "../../utils/format";

// Batas kasbon kosong berarti pelanggan boleh kasbon tanpa batas.
export function creditLimitText(customer) {
  return customer.credit_limit === null
    ? "Tanpa batas"
    : formatCurrency(customer.credit_limit);
}

// Sisa batas yang masih bisa dipakai untuk kasbon baru; null jika tanpa batas.
export function remainingLimit(customer) {
  if (customer.credit_limit === null) {
    return null;
  }

  return Math.max(Number(customer.credit_limit) - Number(customer.balance), 0);
}
