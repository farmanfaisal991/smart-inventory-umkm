import { formatQuantity } from "../../utils/format";

function MovementChange({ quantity, unit, className = "" }) {
  const value = Number(quantity);
  const isIncrease = value > 0;

  return (
    <span
      className={`font-medium whitespace-nowrap ${isIncrease ? "text-[#10B981]" : "text-red-700"} ${className}`}
    >
      {isIncrease ? "+" : "−"}
      {formatQuantity(Math.abs(value))} {unit}
    </span>
  );
}

export default MovementChange;
