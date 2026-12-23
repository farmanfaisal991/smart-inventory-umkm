import { formatQuantity } from "../../utils/format";

// Mis. "Stok keluar · Rusak / cacat" atau "Pembalikan · Penjualan".
export function movementTitle(movement) {
  const detail =
    movement.reason?.label ?? movement.reversed_movement?.type.label;

  return detail ? `${movement.type.label} · ${detail}` : movement.type.label;
}

// Mis. "6 → 0".
export function stockRange(movement) {
  return `${formatQuantity(movement.stock_before)} → ${formatQuantity(movement.stock_after)}`;
}
