import MovementChange from "../movements/MovementChange";

// Selisih stok fisik terhadap stok sistem; 0 ditampilkan sebagai "Sesuai".
function OpnameDifference({ value, unit }) {
  if (Number(value) === 0) {
    return <span className="text-stone-500">Sesuai</span>;
  }

  return <MovementChange quantity={value} unit={unit} />;
}

export default OpnameDifference;
