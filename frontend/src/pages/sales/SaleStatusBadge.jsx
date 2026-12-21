import Badge from "../../components/ui/Badge";

//wWarna badge mengikuti status.value dari API.
const STATUS_TONES = {
  completed: "success",
  cancelled: "neutral",
};

function SaleStatusBadge({ status }) {
  return <Badge tone={STATUS_TONES[status.value]}>{status.label}</Badge>;
}

export default SaleStatusBadge;
