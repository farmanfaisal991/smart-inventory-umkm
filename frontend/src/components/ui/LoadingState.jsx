import { LoaderCircle } from "lucide-react";

//  sedang memuat data: ikon berputar dan teks singkat.
function LoadingState({ label = "Memuat data..." }) {
  return (
    <p role="status" className="flex items-center gap-2 text-sm text-stone-500">
      <LoaderCircle size={16} className="animate-spin" aria-hidden="true" />
      {label}
    </p>
  );
}

export default LoadingState;
