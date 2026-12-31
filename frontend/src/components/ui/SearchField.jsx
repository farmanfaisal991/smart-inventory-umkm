import { Search } from "lucide-react";
import { useEffect, useRef, useState } from "react";

// Jeda setelah ketikan terakhir sebelum pencarian dijalankan.
const SEARCH_DELAY_MS = 400;

const INPUT_CLASS = [
  "block w-full rounded-md border border-stone-300 bg-white py-2.5 pr-3 pl-9",
  "text-base text-stone-900 outline-none transition-colors",
  "placeholder:text-stone-400 focus:border-stone-900 focus:ring-1 focus:ring-stone-900",
].join(" ");

/**
 * Kotak pencarian dengan ikon kaca pembesar, dipakai di daftar Produk, Supplier,
 * Pembelian, dan pemilih produk stok.
 * value: kata pencarian yang sedang berlaku (dari URL).
 * onSearch dipanggil setelah pengguna berhenti mengetik, bukan di setiap huruf.
 * Enter langsung menjalankan pencarian. onEnter (opsional) menggantikan perilaku itu dan
 * menerima (teks, clear), mis. untuk scan barcode; clear() mengosongkan kotak.
 */
function SearchField({
  value,
  onSearch,
  onEnter,
  placeholder,
  label,
  className = "",
}) {
  // Teks di kotak; selama jeda mengetik bisa berbeda dari value.
  const [text, setText] = useState(value);
  const [lastValue, setLastValue] = useState(value);
  const timer = useRef(null);

  // onSearch dari render terakhir untuk dipanggil timer. onSearch dari saat mulai mengetik
  // masih membawa filter lama dari URL, sehingga filter lain (mis. status) yang diubah
  // selama jeda mengetik akan tertimpa.
  const latestOnSearch = useRef(onSearch);

  useEffect(() => {
    latestOnSearch.current = onSearch;
  });

  // value berubah dari luar (mis. Atur ulang): kotak ikut menampilkan nilai baru.
  // Dibandingkan dengan text.trim() agar spasi yang sedang diketik tidak terhapus.
  if (value !== lastValue) {
    setLastValue(value);

    if (value !== text.trim()) {
      setText(value);
    }
  }

  // Batalkan pencarian yang tertunda saat kotak dilepas (pindah halaman atau Atur ulang).
  useEffect(() => () => clearTimeout(timer.current), []);

  function handleChange(event) {
    const nextText = event.target.value;
    setText(nextText);

    clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      latestOnSearch.current(nextText.trim());
    }, SEARCH_DELAY_MS);
  }

  function handleKeyDown(event) {
    // isComposing: Enter untuk memilih kata pada keyboard IME, bukan untuk mencari.
    if (event.key !== "Enter" || event.nativeEvent.isComposing) {
      return;
    }

    // Mencegah form ikut terkirim dan pencarian tertunda berjalan setelahnya.
    event.preventDefault();
    clearTimeout(timer.current);

    const query = text.trim();

    if (onEnter) {
      onEnter(query, () => setText(""));
    } else {
      latestOnSearch.current(query);
    }
  }

  return (
    <div className={`relative ${className}`}>
      <Search
        size={16}
        aria-hidden="true"
        className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-stone-400"
      />
      <input
        type="search"
        value={text}
        onChange={handleChange}
        onKeyDown={handleKeyDown}
        placeholder={placeholder}
        aria-label={label}
        autoComplete="off"
        enterKeyHint="search"
        className={INPUT_CLASS}
      />
    </div>
  );
}

export default SearchField;
