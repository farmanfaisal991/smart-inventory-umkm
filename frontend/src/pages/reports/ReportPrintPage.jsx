import { useQuery } from "@tanstack/react-query";
import { useParams, useSearchParams } from "react-router";
import { CATEGORIES_QUERY_KEY, fetchCategories } from "../../api/categories";
import { fetchReport, REPORTS_QUERY_KEY } from "../../api/reports";
import EmptyState from "../../components/ui/EmptyState";
import ErrorState from "../../components/ui/ErrorState";
import LoadingState from "../../components/ui/LoadingState";
import PrintToolbar from "../../components/ui/PrintToolbar";
import useAuth from "../../hooks/useAuth";
import useAutoPrint from "../../hooks/useAutoPrint";
import { formatDate, formatDateTime, todayInTimeZone } from "../../utils/date";
import {
  buildReportParams,
  formatReportValue,
  MOVEMENT_TYPE_OPTIONS,
  NUMERIC_TYPES,
  readReportFilters,
  REPORT_TYPES,
  STOCK_STATUS_OPTIONS,
} from "./reportTypes";

// Cetakan memuat paling banyak 10 × 100 baris; data yang lebih banyak diambil lewat ekspor CSV.
const PRINT_PAGE_SIZE = 100;
const MAX_PRINT_PAGES = 10;

// Semua halaman data laporan digabung menjadi satu daftar baris.
async function fetchPrintableReport(type, params, signal) {
  const first = await fetchReport(
    type,
    { ...params, per_page: PRINT_PAGE_SIZE },
    signal,
  );
  const lastPage = Math.min(first.meta.last_page, MAX_PRINT_PAGES);
  const rows = [...first.data];

  for (let page = 2; page <= lastPage; page += 1) {
    const next = await fetchReport(
      type,
      { ...params, per_page: PRINT_PAGE_SIZE, page },
      signal,
    );
    rows.push(...next.data);
  }

  return {
    ...first,
    data: rows,
    truncated: first.meta.last_page > MAX_PRINT_PAGES,
  };
}

function optionLabel(options, value) {
  return options.find((option) => option.value === value)?.label ?? value;
}

// Angka rata kanan; angka dan tanggal tidak dipatahkan ke baris baru.
function cellClass(column) {
  if (NUMERIC_TYPES.includes(column.type)) {
    return "text-right whitespace-nowrap";
  }

  return column.type === "date" ? "whitespace-nowrap" : "wrap-anywhere";
}

// Keterangan filter di bawah judul, mis. "Kategori: Sembako · Kata kunci: beras".
function filterText(params, categories) {
  const parts = [];

  if (params.category_id) {
    const category = categories.find(
      (item) => String(item.id) === params.category_id,
    );
    parts.push(`Kategori: ${category?.name ?? params.category_id}`);
  }

  if (params.stock_status) {
    parts.push(
      `Status stok: ${optionLabel(STOCK_STATUS_OPTIONS, params.stock_status)}`,
    );
  }

  if (params.type) {
    parts.push(`Jenis: ${optionLabel(MOVEMENT_TYPE_OPTIONS, params.type)}`);
  }

  if (params.search) {
    parts.push(`Kata kunci: "${params.search}"`);
  }

  return parts.join(" · ");
}

function PrintTable({ columns, rows }) {
  return (
    <table className="w-full border-collapse text-left text-[11px]">
      <thead>
        <tr className="border-y border-stone-400">
          {columns.map((column) => (
            <th
              key={column.key}
              scope="col"
              className={`px-2 py-1.5 font-semibold ${NUMERIC_TYPES.includes(column.type) ? "text-right" : ""}`}
            >
              {column.label}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map((row, index) => (
          <tr key={index} className="break-inside-avoid border-b border-stone-200">
            {columns.map((column) => (
              <td
                key={column.key}
                className={`px-2 py-1 align-top ${cellClass(column)}`}
              >
                {formatReportValue(row[column.key], column.type)}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/**
 * Laporan siap cetak (/reports/:type/print?filter...), tanpa sidebar dan bar atas.
 * Filter sama dengan halaman Laporan; semua baris dicetak (maks. 1.000 baris).
 * Dibuka dari tombol Cetak di halaman Laporan (dialog cetak langsung muncul).
 */
function ReportPrintPage() {
  const { type } = useParams();
  const [searchParams] = useSearchParams();
  const { business, user, can } = useAuth();

  const report = REPORT_TYPES.find(
    (item) =>
      item.type === type && (!item.permission || can(item.permission)),
  );
  const today = todayInTimeZone(business.timezone);
  const params = report
    ? buildReportParams(report, readReportFilters(searchParams, today))
    : {};
  const backTo = `/reports/${type}?${new URLSearchParams(params)}`;

  const reportQuery = useQuery({
    queryKey: [...REPORTS_QUERY_KEY, type, "print", params],
    queryFn: ({ signal }) => fetchPrintableReport(type, params, signal),
    enabled: Boolean(report),
  });

  const categoriesQuery = useQuery({
    queryKey: CATEGORIES_QUERY_KEY,
    queryFn: ({ signal }) => fetchCategories(signal),
    enabled: Boolean(params.category_id),
  });

  const data = reportQuery.data;
  const filters = filterText(params, categoriesQuery.data ?? []);
  useAutoPrint(Boolean(data) && (!params.category_id || !categoriesQuery.isPending));

  return (
    <main className="min-h-screen bg-white px-4 py-6 sm:px-8 print:p-0">
      <PrintToolbar backTo={backTo} className="mb-6" />

      {!report && <EmptyState>Laporan tidak ditemukan.</EmptyState>}

      {reportQuery.isPending && report && (
        <LoadingState label="Menyiapkan laporan..." />
      )}

      {reportQuery.isError && (
        <ErrorState
          error={reportQuery.error}
          retrying={reportQuery.isFetching}
          onRetry={() => reportQuery.refetch()}
        />
      )}

      {data && (
        <article className="text-stone-900">
          <header className="flex flex-wrap items-end justify-between gap-3 border-b-2 border-stone-800 pb-3">
            <div className="min-w-0">
              <p className="text-xs text-stone-600">{business.name}</p>
              <h1 className="text-lg font-bold">Laporan {report.label}</h1>
              <p className="text-sm text-stone-700">
                {report.dated
                  ? `Periode ${formatDate(params.date_from)} – ${formatDate(params.date_to)}`
                  : `Per ${formatDate(today)}`}
              </p>
              {filters && <p className="text-xs text-stone-600">{filters}</p>}
            </div>
            <p className="text-right text-xs text-stone-600">
              {/* Waktu data diambil dari server, bukan waktu tombol Cetak ditekan ulang. */}
              Data per {formatDateTime(reportQuery.dataUpdatedAt, business.timezone)}
              <br />
              Dicetak oleh {user.name}
            </p>
          </header>

          {data.summary.length > 0 && (
            <dl className="my-4 flex flex-wrap gap-x-8 gap-y-2 text-sm">
              {data.summary.map((item) => (
                <div key={item.label}>
                  <dt className="text-xs text-stone-600">{item.label}</dt>
                  <dd className="font-semibold">
                    {formatReportValue(item.value, item.type)}
                  </dd>
                </div>
              ))}
            </dl>
          )}

          {data.data.length > 0 ? (
            <PrintTable columns={data.columns} rows={data.data} />
          ) : (
            <p className="mt-4 text-sm text-stone-600">
              Tidak ada data untuk laporan ini.
            </p>
          )}

          <p className="mt-3 text-xs text-stone-600">
            {data.truncated
              ? `Dicetak ${data.data.length} dari ${data.meta.total} baris. Gunakan Ekspor CSV untuk data lengkap.`
              : `${data.meta.total} baris.`}
          </p>
        </article>
      )}
    </main>
  );
}

export default ReportPrintPage;
