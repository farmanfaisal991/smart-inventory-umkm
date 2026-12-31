import { formatCurrency } from "../../utils/format";

// Sisa kasbon: merah jika masih ada, "Lunas" jika sudah nol.
function BalanceText({ balance, className = "" }) {
  const owing = Number(balance) > 0;

  return (
    <span
      className={`whitespace-nowrap ${owing ? "font-semibold text-red-700" : "text-stone-500"} ${className}`}
    >
      {owing ? formatCurrency(balance) : "Lunas"}
    </span>
  );
}

export default BalanceText;
