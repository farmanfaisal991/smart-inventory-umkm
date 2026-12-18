import { X } from "lucide-react";
import Badge from "../../components/ui/Badge";
import TextField from "../../components/ui/TextField";
import { formatQuantity, parseNumberInput } from "../../utils/format";
import { formatCents, lineTotalCents } from "../../utils/money";

const REMOVE_BUTTON_CLASS = [
  "-m-1 shrink-0 rounded-md p-1 text-stone-500",
  "transition-colors hover:bg-stone-200/70 hover:text-stone-900",
].join(" ");

/**
 * Satu baris barang di form pembelian: produk, jumlah, harga satuan, dan subtotal.
 * Nama kolom memakai id produk (mis. items.12.quantity) agar error dan fokus tepat di baris ini.
 */
function PurchaseItemRow({ item, errors, autoFocus, onChange, onRemove }) {
  const { product } = item;
  const fieldName = (field) => `items.${product.id}.${field}`;
  const subtotal = lineTotalCents(item.quantity, item.unit_price);

  // Merapikan angka saat pindah kolom, mis. "70000" menjadi "70.000".
  function handleBlur(field, value) {
    const number = parseNumberInput(value);

    if (number) {
      onChange(product.id, field, formatQuantity(number));
    }
  }

  return (
    <li className="py-4 first:pt-0 last:pb-0">
      <div className="flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <p className="text-sm font-medium text-stone-900 wrap-anywhere">
            {product.name}
            {product.is_archived && (
              <span className="ml-2 align-middle">
                <Badge>Diarsipkan</Badge>
              </span>
            )}
          </p>
          <p className="mt-0.5 text-xs text-stone-500">{product.sku}</p>
        </div>
        <button
          type="button"
          onClick={() => onRemove(product.id)}
          aria-label={`Hapus ${product.name}`}
          className={REMOVE_BUTTON_CLASS}
        >
          <X size={18} aria-hidden="true" />
        </button>
      </div>

      {errors[fieldName("product_id")] && (
        <p className="mt-1.5 text-sm text-red-700">
          {errors[fieldName("product_id")]}
        </p>
      )}

      <div className="mt-3 grid grid-cols-2 gap-3">
        <TextField
          label={`Jumlah (${product.unit})`}
          name={fieldName("quantity")}
          value={item.quantity}
          onChange={(event) =>
            onChange(product.id, "quantity", event.target.value)
          }
          onBlur={(event) => handleBlur("quantity", event.target.value)}
          error={errors[fieldName("quantity")]}
          inputMode="decimal"
          autoComplete="off"
          autoFocus={autoFocus}
        />
        <TextField
          label="Harga satuan"
          name={fieldName("unit_price")}
          value={item.unit_price}
          onChange={(event) =>
            onChange(product.id, "unit_price", event.target.value)
          }
          onBlur={(event) => handleBlur("unit_price", event.target.value)}
          error={errors[fieldName("unit_price")]}
          inputMode="decimal"
          autoComplete="off"
        />
      </div>

      <div className="mt-2 flex items-baseline justify-between gap-3 text-sm">
        <span className="text-stone-500">Subtotal</span>
        <span className="font-medium text-stone-900">
          {subtotal === null ? "-" : formatCents(subtotal)}
        </span>
      </div>
    </li>
  );
}

export default PurchaseItemRow;
