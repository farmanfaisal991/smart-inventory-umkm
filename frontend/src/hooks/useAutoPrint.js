import { useEffect, useRef } from "react";
import { useLocation, useNavigate } from "react-router";

// Jeda agar halaman selesai digambar sebelum dialog cetak muncul.
const PRINT_DELAY_MS = 300;

/**
 * Membuka dialog cetak sekali setelah data halaman siap (ready), jika halaman dibuka dari
 * tombol Cetak dengan state { autoPrint: true }. Setelah itu tanda tersebut dihapus dari
 * riwayat agar memuat ulang halaman tidak membuka dialog cetak lagi.
 */
function useAutoPrint(ready) {
  const location = useLocation();
  const navigate = useNavigate();
  const started = useRef(false);
  const timer = useRef(null);
  const wanted = location.state?.autoPrint === true;

  useEffect(() => {
    if (!ready || !wanted || started.current) {
      return;
    }

    started.current = true;
    timer.current = setTimeout(() => {
      window.print();
      navigate(`${location.pathname}${location.search}`, {
        replace: true,
        state: { ...location.state, autoPrint: false },
      });
    }, PRINT_DELAY_MS);
  }, [ready, wanted, location, navigate]);

  // Halaman ditinggalkan sebelum dialog muncul. StrictMode (dev) juga memanggil ini sekali
  // saat mount, jadi tanda started ikut direset agar jadwal cetak dibuat ulang.
  useEffect(
    () => () => {
      clearTimeout(timer.current);
      started.current = false;
    },
    [],
  );
}

export default useAutoPrint;
