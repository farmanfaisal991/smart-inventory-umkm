import { LoaderCircle } from "lucide-react";

function FullPageLoader({ label = "Memuat..." }) {
  return (
    <div role="status" className="grid min-h-screen place-items-center">
      <div className="flex items-center gap-2 text-sm text-stone-500">
        <LoaderCircle size={16} className="animate-spin" />
        <span>{label}</span>
      </div>
    </div>
  );
}

export default FullPageLoader;
