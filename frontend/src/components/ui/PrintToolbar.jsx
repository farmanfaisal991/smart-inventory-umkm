import { ArrowLeft, Printer } from "lucide-react";
import { Link } from "react-router";
import Button from "./Button";

// Bar di atas halaman cetak (nota, laporan): kembali dan cetak. Tidak ikut tercetak.
function PrintToolbar({ backTo, backState, className = "" }) {
  return (
    <div
      className={`flex items-center justify-between gap-3 print:hidden ${className}`}
    >
      <Link
        to={backTo}
        state={backState}
        className="inline-flex items-center gap-1.5 text-sm font-medium text-stone-600 hover:text-stone-900"
      >
        <ArrowLeft size={16} aria-hidden="true" />
        Kembali
      </Link>
      <div className="w-32">
        <Button onClick={() => window.print()}>
          <Printer size={16} aria-hidden="true" className="mr-2" />
          Cetak
        </Button>
      </div>
    </div>
  );
}

export default PrintToolbar;
