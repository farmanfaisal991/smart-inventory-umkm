import { formatQuantity } from "../../utils/format";
import OpnameDifference from "./OpnameDifference";

/**
 * Isi dialog penyesuaian: produk yang stoknya akan diubah, mis. "Beras 10 → 8  −2 karung".
 * items: [{ id, product, system_stock, physical_stock, difference }] yang selisihnya ≠ 0.
 */
function OpnameAdjustments({ items }) {
  if (items.length === 0) {
    return (
      <p className="text-sm text-stone-700">
        Semua stok fisik sama dengan stok sistem. Opname ditandai selesai tanpa
        mengubah stok.
      </p>
    );
  }

  return (
    <>
      <p className="text-sm text-stone-700">
        Stok {items.length} produk berikut diubah sesuai hasil hitung fisik:
      </p>
      <ul className="max-h-60 divide-y divide-stone-200 overflow-y-auto rounded-md border border-stone-200 text-sm">
        {items.map((item) => (
          <li
            key={item.id}
            className="flex items-baseline justify-between gap-3 px-3 py-2"
          >
            <span className="min-w-0">
              <span className="block truncate text-stone-800">
                {item.product.name}
              </span>
              <span className="block text-xs text-stone-500">
                {formatQuantity(item.system_stock)} →{" "}
                {formatQuantity(item.physical_stock)} {item.product.unit}
              </span>
            </span>
            <OpnameDifference
              value={item.difference}
              unit={item.product.unit}
            />
          </li>
        ))}
      </ul>
    </>
  );
}

export default OpnameAdjustments;
