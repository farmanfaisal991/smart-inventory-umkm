import { useMutation, useQuery } from "@tanstack/react-query";
import { Download } from "lucide-react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router";
import { CATEGORIES_QUERY_KEY, fetchCategories } from "../../api/categories";
import { downloadReport, fetchReport, reportKey } from "../../api/reports";
import Alert from "../../components/ui/Alert";
import Button from "../../components/ui/Button";
import EmptyState from "../../components/ui/EmptyState";
import ErrorState from "../../components/ui/ErrorState";
import LoadingState from "../../components/ui/LoadingState";
import PageHeader from "../../components/ui/PageHeader";
import Pagination from "../../components/ui/Pagination";
import SelectField from "../../components/ui/SelectField";
import useAuth from "../../hooks/useAuth";
import { getErrorMessage } from "../../utils/apiErrors";
import { todayInTimeZone } from "../../utils/date";
import { saveFile } from "../../utils/download";
import ReportFilters from "./ReportFilters";
import ReportSummary from "./ReportSummary";
import ReportTable from "./ReportTable";
import { REPORT_TYPES } from "./reportTypes";

const FILTER_KEYS = ["search", "category_id", "stock_status", "type"];
// Periode dibawa saat berpindah jenis laporan agar mudah dibandingkan.
const PERIOD_KEYS = ["date_from", "date_to"];

function tabClass(isActive) {
  return [
    "rounded-md px-3 py-1.5 text-sm transition-colors",
    isActive
      ? "bg-stone-900 font-medium text-stone-50"
      : "border border-stone-300 text-stone-700 hover:bg-stone-200/70",
  ].join(" ");
}

// Parameter API: filter yang dipakai laporan ini, periode (laporan bertanggal), dan halaman.
function buildParams(report, filters, page) {
  const params = {};

  report.filters.forEach((key) => {
    if (filters[key]) {
      params[key] = filters[key];
    }
  });

  if (report.dated) {
    params.date_from = filters.date_from;
    params.date_to = filters.date_to;
  }

  if (page > 1) {
    params.page = page;
  }

  return params;
}

function emptyMessage(meta, hasFilter) {
  if (meta.total > 0) {
    return "Tidak ada data di halaman ini.";
  }

  return hasFilter
    ? "Tidak ada data yang cocok dengan filter."
    : "Belum ada data untuk laporan ini.";
}

/**
 * Halaman Laporan (/reports/:type), untuk owner dan admin (laporan pembelian khusus owner).
 * Jenis laporan ada di alamat, filter di query string, mis.
 * /reports/stock-out?date_from=2026-12-01&date_to=2026-12-29.
 */
function ReportsPage() {
  const { type = "inventory" } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const { can, business } = useAuth();

  const reports = REPORT_TYPES.filter(
    (item) => !item.permission || can(item.permission),
  );
  const report = reports.find((item) => item.type === type);
  const today = todayInTimeZone(business.timezone);
  const monthStart = `${today.slice(0, 8)}01`;

  // Tanpa periode di alamat: awal bulan ini sampai hari ini (sama dengan bawaan backend).
  const filters = {
    ...Object.fromEntries(
      FILTER_KEYS.map((key) => [key, searchParams.get(key) ?? ""]),
    ),
    date_from: searchParams.get("date_from") || monthStart,
    date_to: searchParams.get("date_to") || today,
  };
  const page = Number(searchParams.get("page")) || 1;
  const params = report ? buildParams(report, filters, page) : {};
  // Ekspor berisi semua baris sesuai filter, tanpa nomor halaman.
  const exportParams = report ? buildParams(report, filters, 1) : {};
  const rangeError =
    report?.dated && filters.date_to < filters.date_from
      ? "Tanggal akhir tidak boleh sebelum tanggal awal."
      : "";
  const hasFilter = FILTER_KEYS.some((key) => filters[key] !== "");
  const canReset = hasFilter || PERIOD_KEYS.some((key) => searchParams.has(key));

  const reportQuery = useQuery({
    queryKey: reportKey(type, params),
    queryFn: ({ signal }) => fetchReport(type, params, signal),
    // Data lama hanya dipertahankan untuk jenis laporan yang sama (kolomnya sama).
    placeholderData: (previousData, previousQuery) =>
      previousQuery?.queryKey[1] === type ? previousData : undefined,
    enabled: Boolean(report) && !rangeError,
  });

  const categoriesQuery = useQuery({
    queryKey: CATEGORIES_QUERY_KEY,
    queryFn: ({ signal }) => fetchCategories(signal),
    enabled: Boolean(report?.filters.includes("category_id")),
  });

  const exportMutation = useMutation({
    mutationFn: () => downloadReport(type, exportParams),
    onSuccess: ({ blob, filename }) => saveFile(blob, filename),
  });

  function reportUrl(reportType) {
    const period = new URLSearchParams();

    PERIOD_KEYS.forEach((key) => {
      if (searchParams.get(key)) {
        period.set(key, searchParams.get(key));
      }
    });

    const query = period.toString();
    return `/reports/${reportType}${query ? `?${query}` : ""}`;
  }

  // replace: perubahan filter dan halaman tidak menumpuk di riwayat tombol Back.
  function changeParams(changes) {
    setSearchParams(
      (current) => {
        const next = new URLSearchParams(current);

        Object.entries(changes).forEach(([key, value]) => {
          if (value) {
            next.set(key, value);
          } else {
            next.delete(key);
          }
        });

        return next;
      },
      { replace: true },
    );
  }

  function handleFilterChange(changes) {
    exportMutation.reset();
    changeParams({ ...changes, page: "" });
  }

  function handleReset() {
    exportMutation.reset();
    setSearchParams({}, { replace: true });
  }

  function handlePageChange(nextPage) {
    changeParams({ page: nextPage > 1 ? String(nextPage) : "" });
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  return (
    <>
      <PageHeader
        title="Laporan"
        description="Ringkasan persediaan dan transaksi toko. Ekspor ke CSV untuk dibuka di Excel atau Google Sheets."
      />

      <div className="mb-4 md:hidden">
        <SelectField
          label="Jenis laporan"
          name="report"
          value={report ? type : ""}
          onChange={(event) => navigate(reportUrl(event.target.value))}
          options={[
            ...(report ? [] : [{ value: "", label: "Pilih laporan" }]),
            ...reports.map((item) => ({ value: item.type, label: item.label })),
          ]}
        />
      </div>

      <nav aria-label="Jenis laporan" className="mb-6 hidden flex-wrap gap-2 md:flex">
        {reports.map((item) => (
          <Link
            key={item.type}
            to={reportUrl(item.type)}
            aria-current={item.type === type ? "page" : undefined}
            className={tabClass(item.type === type)}
          >
            {item.label}
          </Link>
        ))}
      </nav>

      {!report && <EmptyState>Laporan tidak ditemukan.</EmptyState>}

      {report && (
        <>
          <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
            <div className="min-w-0">
              <h2 className="text-base font-semibold text-stone-900">
                {report.label}
              </h2>
              <p className="mt-0.5 text-sm text-stone-500">
                {report.description}
              </p>
            </div>
            <div className="shrink-0 sm:w-40">
              <Button
                variant="secondary"
                loading={exportMutation.isPending}
                disabled={Boolean(rangeError) || !reportQuery.isSuccess}
                onClick={() => exportMutation.mutate()}
              >
                <Download size={16} aria-hidden="true" className="mr-2" />
                Ekspor CSV
              </Button>
            </div>
          </div>

          {exportMutation.isError && (
            <div className="mb-4">
              <Alert type="error">{getErrorMessage(exportMutation.error)}</Alert>
            </div>
          )}

          <ReportFilters
            key={type}
            report={report}
            filters={filters}
            categories={categoriesQuery.data ?? []}
            today={today}
            rangeError={rangeError}
            canReset={canReset}
            onChange={handleFilterChange}
            onReset={handleReset}
          />

          {reportQuery.isPending && !rangeError && (
            <LoadingState label="Memuat laporan..." />
          )}

          {reportQuery.isError && (
            <ErrorState
              error={reportQuery.error}
              retrying={reportQuery.isFetching}
              onRetry={() => reportQuery.refetch()}
            />
          )}

          {reportQuery.isSuccess && !rangeError && (
            <div
              aria-busy={reportQuery.isPlaceholderData}
              className={`transition-opacity ${reportQuery.isPlaceholderData ? "opacity-60" : ""}`}
            >
              <ReportSummary items={reportQuery.data.summary} />
              <ReportTable
                columns={reportQuery.data.columns}
                rows={reportQuery.data.data}
                emptyMessage={emptyMessage(reportQuery.data.meta, hasFilter)}
              />
              {reportQuery.data.meta.total > 0 && (
                <Pagination
                  meta={reportQuery.data.meta}
                  itemLabel="baris"
                  disabled={reportQuery.isPlaceholderData}
                  onPageChange={handlePageChange}
                />
              )}
            </div>
          )}
        </>
      )}
    </>
  );
}

export default ReportsPage;
