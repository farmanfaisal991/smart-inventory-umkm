import Badge from "../../components/ui/Badge";

// Warna badge mengikuti stock_status.value dari API.
const STOCK_TONES = {
  available: "success",
  low: "warning",
  out: "danger",
};

// archived: produk arsip hanya diberi badge "Diarsipkan"; status stok tidak relevan.
function ProductStatusBadges({ product, archived = false, className = "" }) {
  return (
    <div className={`flex flex-wrap gap-1 ${className}`}>
      {archived ? (
        <Badge>Diarsipkan</Badge>
      ) : (
        <>
          <Badge tone={STOCK_TONES[product.stock_status.value]}>
            {product.stock_status.label}
          </Badge>
          {!product.is_active && <Badge>Nonaktif</Badge>}
        </>
      )}
    </div>
  );
}

export default ProductStatusBadges;
