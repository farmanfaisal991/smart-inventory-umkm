import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Download, FileUp } from "lucide-react";
import { useState } from "react";
import { useNavigate } from "react-router";
import { downloadImportTemplate, importProducts } from "../../api/products";
import Alert from "../../components/ui/Alert";
import BackLink from "../../components/ui/BackLink";
import Button from "../../components/ui/Button";
import PageHeader from "../../components/ui/PageHeader";
import { getErrorMessage } from "../../utils/apiErrors";
import { saveFile } from "../../utils/download";

// Sama dengan batas backend (ProductImportRequest dan ProductImportService).
const MAX_FILE_SIZE = 2 * 1024 * 1024;
const ACCEPTED_EXTENSIONS = [".xlsx", ".csv"];

const COLUMN_GUIDE = [
  ["sku", true, "Kode unik: huruf, angka, - dan _. Boleh diisi nomor barcode kemasan (kolom ini berformat Teks)."],
  ["nama", true, "Nama produk."],
  ["kategori", false, "Nama kategori. Dibuat otomatis jika belum ada."],
  ["satuan", true, "Mis. pcs, kg, karung."],
  ["harga_beli", true, "Angka tanpa Rp, mis. 68000 atau 68.000."],
  ["harga_jual", false, "Boleh kosong."],
  ["stok_minimum", false, "Kosong = stok minimum default di Pengaturan toko."],
  ["stok_awal", false, "Dicatat di riwayat sebagai stok awal. Kosong = 0."],
  ["deskripsi", false, "Boleh kosong."],
];

const FILE_INPUT_CLASS = [
  "block w-full text-sm text-stone-600",
  "file:mr-3 file:rounded-lg file:border-0 file:bg-blue-50 file:px-4 file:py-2.5",
  "file:text-sm file:font-medium file:text-blue-700 hover:file:bg-blue-100",
].join(" ");

const SECTION_CLASS = "rounded-2xl border border-stone-200/80 bg-white p-5 shadow-sm";

function fileError(file) {
  if (!file) {
    return "Pilih file Excel atau CSV terlebih dahulu.";
  }

  const name = file.name.toLowerCase();

  if (!ACCEPTED_EXTENSIONS.some((extension) => name.endsWith(extension))) {
    return "File harus berformat Excel (.xlsx) atau CSV (.csv).";
  }

  if (file.size > MAX_FILE_SIZE) {
    return "Ukuran file maksimal 2 MB.";
  }

  return "";
}

/**
 * Halaman Impor produk (/products/import), untuk izin products.manage.
 * Urutan tampilan: unduh template Excel beserta panduan kolom, lalu unggah file (.xlsx atau
 * .csv). Jika ada baris yang salah, daftar kesalahan dari server ditampilkan dan tidak ada
 * produk yang disimpan.
 */
function ProductImportPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [file, setFile] = useState(null);
  const [error, setError] = useState("");

  const templateMutation = useMutation({
    mutationFn: downloadImportTemplate,
    onSuccess: ({ blob, filename }) => saveFile(blob, filename),
  });

  const importMutation = useMutation({
    mutationFn: importProducts,
    onSuccess: (result) => {
      // Produk, kategori, Beranda, riwayat stok, dan laporan ikut berubah.
      queryClient.invalidateQueries();
      navigate("/products", { state: { notice: result.message } });
    },
  });

  const rowErrors = importMutation.error?.response?.data?.errors?.file ?? [];

  function handleFileChange(event) {
    setFile(event.target.files[0] ?? null);
    setError("");
    importMutation.reset();
  }

  function handleSubmit(event) {
    event.preventDefault();

    const message = fileError(file);
    setError(message);

    if (!message) {
      importMutation.mutate(file);
    }
  }

  return (
    <div className="max-w-3xl">
      <BackLink to="/products">Daftar produk</BackLink>

      <PageHeader
        title="Impor produk"
        description="Tambahkan banyak produk sekaligus dari file Excel atau CSV."
      />

      <section className={SECTION_CLASS}>
        <h2 className="text-base font-semibold text-stone-900">
          1. Siapkan file
        </h2>
        <p className="mt-1 text-sm text-stone-500">
          Unduh template Excel, ganti baris contoh dengan produk Anda (satu
          produk per baris), lalu simpan. Kolom bertanda * wajib diisi.
        </p>

        <div className="mt-4 sm:w-56">
          <Button
            variant="secondary"
            loading={templateMutation.isPending}
            onClick={() => templateMutation.mutate()}
          >
            <Download size={16} aria-hidden="true" className="mr-2" />
            Unduh template Excel
          </Button>
        </div>

        {templateMutation.isError && (
          <div className="mt-3">
            <Alert type="error">{getErrorMessage(templateMutation.error)}</Alert>
          </div>
        )}

        <dl className="mt-5 divide-y divide-stone-100 rounded-xl border border-stone-200 text-sm">
          {COLUMN_GUIDE.map(([column, required, description]) => (
            <div key={column} className="grid gap-1 px-4 py-2.5 sm:grid-cols-[9rem_1fr]">
              <dt className="font-mono text-xs leading-5 text-stone-900">
                {column}
                {required && <span className="text-red-600"> *</span>}
              </dt>
              <dd className="text-stone-600">{description}</dd>
            </div>
          ))}
        </dl>

        <p className="mt-3 text-xs text-stone-500">
          File CSV juga bisa dipakai, mis. hasil unduhan Google Sheets, dengan
          judul kolom yang sama.
        </p>
      </section>

      <form onSubmit={handleSubmit} noValidate className={`${SECTION_CLASS} mt-4`}>
        <h2 className="text-base font-semibold text-stone-900">
          2. Unggah file
        </h2>
        <p className="mt-1 text-sm text-stone-500">
          Semua baris diperiksa dulu. Jika ada satu baris yang salah, tidak ada
          produk yang disimpan.
        </p>

        <div className="mt-4">
          <label htmlFor="import-file" className="block text-sm font-medium text-stone-700">
            File Excel atau CSV
          </label>
          <input
            id="import-file"
            type="file"
            accept=".xlsx,.csv"
            onChange={handleFileChange}
            className={`mt-1.5 ${FILE_INPUT_CLASS}`}
          />
          {error && <p className="mt-1.5 text-sm text-red-700">{error}</p>}
        </div>

        {importMutation.isError && (
          <div role="alert" className="mt-4 rounded-md border border-red-200 bg-red-50 px-3 py-2.5 text-sm text-red-800">
            {rowErrors.length > 0 ? (
              <>
                <p className="font-medium">
                  Impor dibatalkan. Perbaiki file lalu unggah ulang:
                </p>
                <ul className="mt-2 list-disc space-y-1 pl-5">
                  {rowErrors.map((message) => (
                    <li key={message}>{message}</li>
                  ))}
                </ul>
              </>
            ) : (
              getErrorMessage(importMutation.error)
            )}
          </div>
        )}

        <div className="mt-5 sm:w-48">
          <Button type="submit" loading={importMutation.isPending}>
            <FileUp size={16} aria-hidden="true" className="mr-2" />
            Impor produk
          </Button>
        </div>
      </form>
    </div>
  );
}

export default ProductImportPage;
