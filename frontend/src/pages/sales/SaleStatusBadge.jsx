import Badge from "../../components/ui/Badge";

//warna badge mengikuti status.value dari api
const STATUS_TONES = {
  completed: "succes",
  cancelled: "neutral",
};

function SaleStatusBadge({ status }) {
  return <Badge tone={STATUS_TONES[status.value]}>{status.label}</Badge>;
}

export default SaleStatusBadge;
