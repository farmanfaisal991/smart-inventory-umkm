import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { useSearchParams } from "react-router";
import { activityLogListKey, fetchActivityLogs } from "../../api/activityLogs";
import { fetchUsers, USERS_QUERY_KEY } from "../../api/users";
import EmptyState from "../../components/ui/EmptyState";
import ErrorState from "../../components/ui/ErrorState";
import LoadingState from "../../components/ui/LoadingState";
import PageHeader from "../../components/ui/PageHeader";
import Pagination from "../../components/ui/Pagination";
import SearchField from "../../components/ui/SearchField";
import SelectField from "../../components/ui/SelectField";
import TextField from "../../components/ui/TextField";
import useAuth from "../../hooks/useAuth";
import { formatDateTime, todayInTimeZone } from "../../utils/date";

const FILTER_KEYS = ["search", "user_id", "date_from", "date_to"];

function buildParams(filters, page) {
  const params = Object.fromEntries(
    Object.entries(filters).filter(([, value]) => value !== ""),
  );

  if (page > 1) {
    params.page = page;
  }

  return params;
}

/**
 * Halaman Log Aktivitas (/activity), khusus pemilik toko: siapa melakukan apa dan kapan.
 * Filter disimpan di URL, mis. /activity?user_id=3&date_from=2026-12-01.
 */
function ActivityLogsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { business } = useAuth();
  const today = todayInTimeZone(business.timezone);
  // Diganti saat Atur ulang agar kotak cari kosong lagi dan pencarian tertunda batal.
  const [searchKey, setSearchKey] = useState(0);

  const filters = Object.fromEntries(
    FILTER_KEYS.map((key) => [key, searchParams.get(key) ?? ""]),
  );
  const page = Number(searchParams.get("page")) || 1;
  const params = buildParams(filters, page);
  const rangeError =
    filters.date_from && filters.date_to && filters.date_to < filters.date_from
      ? "Tanggal akhir tidak boleh sebelum tanggal awal."
      : "";
  const hasFilter = Object.values(filters).some(Boolean);

  const logsQuery = useQuery({
    queryKey: activityLogListKey(params),
    queryFn: ({ signal }) => fetchActivityLogs(params, signal),
    placeholderData: keepPreviousData,
    enabled: !rangeError,
  });

  const usersQuery = useQuery({
    queryKey: USERS_QUERY_KEY,
    queryFn: ({ signal }) => fetchUsers(signal),
  });

  const userOptions = [
    { value: "", label: "Semua pengguna" },
    ...(usersQuery.data ?? []).map((member) => ({
      value: String(member.id),
      label: member.name,
    })),
  ];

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
    changeParams({ ...changes, page: "" });
  }

  function handleFieldChange(event) {
    handleFilterChange({ [event.target.name]: event.target.value });
  }

  function handleReset() {
    setSearchKey((key) => key + 1);
    setSearchParams({}, { replace: true });
  }

  function handlePageChange(nextPage) {
    changeParams({ page: nextPage > 1 ? String(nextPage) : "" });
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  const logs = logsQuery.data?.data ?? [];

  return (
    <>
      <PageHeader
        title="Log Aktivitas"
        description="Catatan siapa melakukan apa di aplikasi toko ini, dari yang terbaru."
      />

      <div className="mb-4 space-y-3">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4 lg:items-end">
          <SearchField
            key={searchKey}
            value={filters.search}
            onSearch={(search) => handleFilterChange({ search })}
            placeholder="Cari aktivitas"
            label="Cari aktivitas"
          />
          <SelectField
            label="Pengguna"
            name="user_id"
            value={filters.user_id}
            onChange={handleFieldChange}
            options={userOptions}
          />
          <TextField
            label="Dari tanggal"
            type="date"
            name="date_from"
            value={filters.date_from}
            onChange={handleFieldChange}
            max={filters.date_to || today}
          />
          <TextField
            label="Sampai tanggal"
            type="date"
            name="date_to"
            value={filters.date_to}
            onChange={handleFieldChange}
            min={filters.date_from || undefined}
            max={today}
            error={rangeError}
          />
        </div>

        {hasFilter && (
          <div className="flex justify-end">
            <button
              type="button"
              onClick={handleReset}
              className="text-sm font-medium text-stone-600 underline-offset-2 hover:underline"
            >
              Atur ulang
            </button>
          </div>
        )}
      </div>

      {logsQuery.isPending && !rangeError && (
        <LoadingState label="Memuat log aktivitas..." />
      )}

      {logsQuery.isError && (
        <ErrorState
          error={logsQuery.error}
          retrying={logsQuery.isFetching}
          onRetry={() => logsQuery.refetch()}
        />
      )}

      {logsQuery.isSuccess && !rangeError && (
        <div
          aria-busy={logsQuery.isPlaceholderData}
          className={`transition-opacity ${logsQuery.isPlaceholderData ? "opacity-60" : ""}`}
        >
          {logs.length === 0 ? (
            <EmptyState>
              {hasFilter
                ? "Tidak ada aktivitas yang cocok dengan filter."
                : "Belum ada aktivitas."}
            </EmptyState>
          ) : (
            <ul className="divide-y divide-stone-200 rounded-lg border border-stone-200">
              {logs.map((log) => (
                <li key={log.id} className="px-4 py-3">
                  <p className="text-sm text-stone-900 wrap-anywhere">
                    {log.description}
                  </p>
                  <p className="mt-0.5 text-xs text-stone-500">
                    {log.user?.name ?? "Sistem"} ·{" "}
                    {formatDateTime(log.created_at, business.timezone)}
                  </p>
                </li>
              ))}
            </ul>
          )}

          {logsQuery.data.meta.total > 0 && (
            <Pagination
              meta={logsQuery.data.meta}
              itemLabel="aktivitas"
              disabled={logsQuery.isPlaceholderData}
              onPageChange={handlePageChange}
            />
          )}
        </div>
      )}
    </>
  );
}

export default ActivityLogsPage;
