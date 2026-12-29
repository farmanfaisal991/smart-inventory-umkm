import EmptyState from "../../components/ui/EmptyState";
import { formatReportValue, NUMERIC_TYPES, signedTone } from "./reportTypes";

const HEAD_CELL = "px-4 py-3 font-medium whitespace-nowrap";
const CELL = "px-4 py-3 align-top";

// Kolom yang dijadikan judul kartu di HP.
const TITLE_KEYS = ["name", "product", "po_number"];

function cellClass(column, value) {
  if (column.type === "signed") {
    return `${CELL} text-right font-medium whitespace-nowrap ${signedTone(value)}`;
  }

  if (NUMERIC_TYPES.includes(column.type)) {
    return `${CELL} text-right whitespace-nowrap text-stone-900`;
  }

  if (column.type === "date") {
    return `${CELL} whitespace-nowrap text-stone-700`;
  }

  return `${CELL} min-w-28 text-stone-700 wrap-anywhere`;
}

/**
 * Tabel laporan generik dari daftar kolom API: kartu di HP, tabel mulai layar md.
 * Baris laporan tidak punya id, sehingga urutan baris dipakai sebagai key.
 */
function ReportTable({ columns, rows, emptyMessage }) {
  if (rows.length === 0) {
    return <EmptyState>{emptyMessage}</EmptyState>;
  }

  const titleColumn =
    columns.find((column) => TITLE_KEYS.includes(column.key)) ?? columns[0];
  const otherColumns = columns.filter((column) => column !== titleColumn);

  return (
    <>
      <ul className="divide-y divide-stone-200 rounded-lg border border-stone-200 md:hidden">
        {rows.map((row, index) => (
          <li key={index} className="px-4 py-3">
            <p className="text-sm font-medium text-stone-900 wrap-anywhere">
              {formatReportValue(row[titleColumn.key], titleColumn.type)}
            </p>
            <dl className="mt-2 grid grid-cols-2 gap-x-3 gap-y-2 text-sm">
              {otherColumns.map((column) => (
                <div key={column.key} className="min-w-0">
                  <dt className="text-xs text-stone-500">{column.label}</dt>
                  <dd
                    className={`wrap-anywhere ${column.type === "signed" ? `font-medium ${signedTone(row[column.key])}` : "text-stone-800"}`}
                  >
                    {formatReportValue(row[column.key], column.type)}
                  </dd>
                </div>
              ))}
            </dl>
          </li>
        ))}
      </ul>

      <div className="hidden overflow-x-auto rounded-lg border border-stone-200 md:block">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-stone-200 text-xs text-stone-500">
            <tr>
              {columns.map((column) => (
                <th
                  key={column.key}
                  scope="col"
                  className={`${HEAD_CELL} ${NUMERIC_TYPES.includes(column.type) ? "text-right" : ""}`}
                >
                  {column.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-stone-200">
            {rows.map((row, index) => (
              <tr key={index}>
                {columns.map((column) => (
                  <td
                    key={column.key}
                    className={cellClass(column, row[column.key])}
                  >
                    {formatReportValue(row[column.key], column.type)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}

export default ReportTable;
