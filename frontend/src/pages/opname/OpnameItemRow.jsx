import { X } from "lucide-react";
import Badge from "../../components/ui/Badge";
import TextField from "../../components/ui/TextField";
import { formatQuantity, parseNumberInput } from "../../utils/format";
import OpnameDifference from "./OpnameDifference";
import { physicalDifference } from "./opnameStock";

const REMOVE_BUTTON_CLASS = [
  "-m-1 shrink-0 rounded-md p-1 text-stone-500",
  "transition-colors hover:bg-stone-200/70 hover:text-stone-900",
].join(" ");

const SYSTEM_STOCK_CLASS = [
  "mt-1.5 rounded-md border border-stone-200 bg-stone-200/40",
  "px-3 py-2.5 text-base text-stone-700",
].join(" ");

/**
 * Satu produk di form opname: stok sistem, isian stok fisik, selisih, dan alasan.
 * Kolom alasan baru muncul jika stok fisik berbeda dari stok sistem.
 * Nama kolom memakai id produk (mis. items.12.physical_stock) agar error dan fokus tepat di baris ini.
 */
function OpnameItemRow({ item, errors, autoFocus, onChange, onRemove }) {
  const { product } = item;
  const fieldName = (field) => `items.${product.id}.${field}`;
  const difference = physicalDifference(
    item.system_stock,
    item.physical_stock,
  );

  // Merapikan angka saat pindah kolom, mis. "1250" menjadi "1.250".
  function handleBlur(event) {
    const number = parseNumberInput(event.target.value);

    if (number) {
      onChange(product.id, "physical_stock", formatQuantity(number));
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

      {item.changed_from !== null && (
        <p className="mt-2 rounded-md bg-amber-50 px-3 py-2 text-sm text-amber-800">
          Stok sistem berubah dari {formatQuantity(item.changed_from)} menjadi{" "}
          {formatQuantity(item.system_stock)} {product.unit} sejak dihitung.
          Hitung ulang produk ini.
        </p>
      )}

      {errors[fieldName("product_id")] && (
        <p className="mt-1.5 text-sm text-red-700">
          {errors[fieldName("product_id")]}
        </p>
      )}

      <div className="mt-3 grid grid-cols-2 gap-3">
        <div>
          <p className="text-sm font-medium text-stone-700">Stok sistem</p>
          <p className={SYSTEM_STOCK_CLASS}>
            {formatQuantity(item.system_stock)} {product.unit}
          </p>
        </div>
        <TextField
          label={`Stok fisik (${product.unit})`}
          name={fieldName("physical_stock")}
          value={item.physical_stock}
          onChange={(event) =>
            onChange(product.id, "physical_stock", event.target.value)
          }
          onBlur={handleBlur}
          error={errors[fieldName("physical_stock")]}
          inputMode="decimal"
          autoComplete="off"
          autoFocus={autoFocus}
        />
      </div>

      <div className="mt-2 flex items-baseline justify-between gap-3 text-sm">
        <span className="text-stone-500">Selisih</span>
        {difference === null ? (
          <span className="text-stone-400">Belum dihitung</span>
        ) : (
          <OpnameDifference value={difference} unit={product.unit} />
        )}
      </div>

      {difference !== null && difference !== 0 && (
        <div className="mt-3">
          <TextField
            label="Alasan selisih"
            name={fieldName("reason")}
            value={item.reason}
            onChange={(event) =>
              onChange(product.id, "reason", event.target.value)
            }
            error={errors[fieldName("reason")]}
            placeholder="Mis. rusak, hilang, atau salah catat"
            maxLength={255}
            autoComplete="off"
          />
        </div>
      )}
    </li>
  );
}

export default OpnameItemRow;
