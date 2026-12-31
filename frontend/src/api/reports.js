import apiClient from "./client";
import { downloadApiFile } from "./files";

export const REPORTS_QUERY_KEY = ["reports"];

export function reportKey(type, params) {
  return [...REPORTS_QUERY_KEY, type, params];
}

// Respons: { data, meta, title, columns, summary, filters }.
export async function fetchReport(type, params, signal) {
  const response = await apiClient.get(`/reports/${type}`, { params, signal });
  return response.data;
}

// File Excel (.xlsx) berisi semua baris sesuai filter.
export function downloadReport(type, params) {
  return downloadApiFile(
    `/reports/${type}/export`,
    params,
    `laporan-${type}.xlsx`,
  );
}
