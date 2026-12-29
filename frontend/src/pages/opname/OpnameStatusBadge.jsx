import Badge from "../../components/ui/Badge";

// Warna badge mengikuti status.value dari API.
const STATUS_TONES = {
  draft: "warning",
  completed: "success",
};

function OpnameStatusBadge({ status }) {
  return <Badge tone={STATUS_TONES[status.value]}>{status.label}</Badge>;
}

export default OpnameStatusBadge;
