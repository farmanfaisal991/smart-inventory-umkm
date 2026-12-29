import { formatReportValue } from "./reportTypes";

// Kartu ringkasan laporan (total sesuai filter, bukan hanya halaman ini).
function ReportSummary({ items }) {
  return (
    <dl className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
      {items.map((item) => (
        <div
          key={item.label}
          className="min-w-0 rounded-lg border border-stone-200 p-4"
        >
          <dt className="text-sm text-stone-500">{item.label}</dt>
          <dd className="mt-1 text-lg font-semibold tracking-tight text-stone-900 wrap-anywhere">
            {formatReportValue(item.value, item.type)}
          </dd>
        </div>
      ))}
    </dl>
  );
}

export default ReportSummary;
