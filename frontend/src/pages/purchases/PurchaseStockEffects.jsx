import { formatQuantity } from "../../utils/format";

// Dampak stok per barang, mis. "Beras Premium 5 kg  +10 karung".
// sign: "+" saat diselesaikan, "−" saat pembelian selesai dibatalkan.
function PurchaseStockEffects({ items, sign }) {
  return (
    <ul className="max-h-60 divide-y divide-stone-200 overflow-y-auto rounded-md border border-stone-200 text-sm">
      {items.map((item) => (
        <li
          key={item.id}
          className="flex items-baseline justify-between gap-3 px-3 py-2"
        >
          <span className="min-w-0 truncate text-stone-800">
            {item.product.name}
          </span>
          <span className="shrink-0 font-medium text-stone-900">
            {sign}
            {formatQuantity(item.quantity)} {item.product.unit}
          </span>
        </li>
      ))}
    </ul>
  );
}

export default PurchaseStockEffects;
