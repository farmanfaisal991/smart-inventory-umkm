import { useState } from "react";
import { formatQuantity } from "../../utils/format";

const IN_BAR_CLASS = "bg-blue-500";
const OUT_BAR_CLASS = "bg-orange-400";

const shortDate = new Intl.DateTimeFormat("id-ID", {
  day: "numeric",
  month: "short",
  timeZone: "UTC",
});

const longDate = new Intl.DateTimeFormat("id-ID", {
  weekday: "long",
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "UTC",
});

// Tanggal tanpa jam dibaca sebagai UTC agar tidak bergeser hari.
function formatDay(isoDate, formatter) {
  return formatter.format(new Date(`${isoDate}T00:00:00Z`));
}

// Persen dari setengah tinggi grafik; nilai kecil tetap diberi tinggi minimum agar terlihat.
function barHeight(value, max) {
  return value > 0 ? `${Math.max((value / max) * 100, 4)}%` : "0%";
}

function Legend({ colorClass, children }) {
  return (
    <span className="flex items-center gap-1.5">
      <span
        aria-hidden="true"
        className={`size-2.5 rounded-sm ${colorClass}`}
      />
      {children}
    </span>
  );
}

/**
 * Barang masuk (batang ke atas) dan keluar (ke bawah) per hari dari GET /dashboard.
 * Arahkan kursor atau ketuk batang untuk melihat angkanya; di keyboard pakai panah kiri/kanan.
 */
function MovementChart({ movements, className = "" }) {
  const days = movements.daily.map((day) => ({
    date: day.date,
    in: Number(day.in),
    out: Number(day.out),
  }));
  const max = Math.max(...days.map((day) => Math.max(day.in, day.out)));
  // Hari ini (batang paling kanan) terpilih saat pertama tampil.
  const [selectedIndex, setSelectedIndex] = useState(days.length - 1);
  const selected = days[selectedIndex];

  // Hanya batang terpilih yang bisa dicapai dengan Tab; panah memindahkan pilihan.
  function handleKeyDown(event) {
    const step = { ArrowLeft: -1, ArrowRight: 1 }[event.key];

    if (!step) {
      return;
    }

    event.preventDefault();
    const next = Math.min(Math.max(selectedIndex + step, 0), days.length - 1);
    setSelectedIndex(next);
    event.currentTarget.parentElement.children[next].focus();
  }

  return (
    <section className={className}>
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <div>
          <h2 className="text-base font-semibold text-stone-900">
            Tren barang masuk & keluar
          </h2>
          <p className="text-xs text-stone-500">30 hari terakhir</p>
        </div>
        <div className="flex gap-3 text-xs text-stone-500">
          <Legend colorClass={IN_BAR_CLASS}>Masuk</Legend>
          <Legend colorClass={OUT_BAR_CLASS}>Keluar</Legend>
        </div>
      </div>

      {max === 0 ? (
        <p className="mt-3 text-sm text-stone-500">
          Belum ada barang masuk atau keluar dalam 30 hari terakhir.
        </p>
      ) : (
        <>
          <p className="mt-3 text-sm text-stone-700">
            <span className="font-medium text-stone-900">
              {formatDay(selected.date, longDate)}
            </span>
            {" · "}masuk {formatQuantity(selected.in)} · keluar{" "}
            {formatQuantity(selected.out)}
          </p>

          <div className="relative mt-3 h-44">
            <div
              role="group"
              aria-label="Barang masuk dan keluar per hari"
              className="flex h-full"
            >
              {days.map((day, index) => {
                const isSelected = index === selectedIndex;

                return (
                  <button
                    key={day.date}
                    type="button"
                    tabIndex={isSelected ? 0 : -1}
                    aria-pressed={isSelected}
                    aria-label={`${formatDay(day.date, longDate)}: masuk ${formatQuantity(day.in)}, keluar ${formatQuantity(day.out)}`}
                    onClick={() => setSelectedIndex(index)}
                    onMouseEnter={() => setSelectedIndex(index)}
                    onKeyDown={handleKeyDown}
                    className={`flex min-w-0 flex-1 flex-col rounded-sm px-px ${isSelected ? "bg-blue-50" : ""}`}
                  >
                    <span className="flex flex-1 items-end">
                      <span
                        className={`w-full rounded-t-sm ${IN_BAR_CLASS}`}
                        style={{ height: barHeight(day.in, max) }}
                      />
                    </span>
                    <span className="flex flex-1 items-start">
                      <span
                        className={`w-full rounded-b-sm ${OUT_BAR_CLASS}`}
                        style={{ height: barHeight(day.out, max) }}
                      />
                    </span>
                  </button>
                );
              })}
            </div>
            {/* Garis nol, digambar di atas batang. */}
            <span
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 top-1/2 h-px bg-stone-300"
            />
          </div>

          <div className="mt-1 flex justify-between text-xs text-stone-500">
            <span>{formatDay(days[0].date, shortDate)}</span>
            <span>
              {formatDay(days[Math.floor(days.length / 2)].date, shortDate)}
            </span>
            <span>{formatDay(days.at(-1).date, shortDate)}</span>
          </div>
          <p className="mt-2 text-xs text-stone-500">
            Batang tertinggi {formatQuantity(max)} · jumlah gabungan semua
            satuan.
          </p>
        </>
      )}
    </section>
  );
}

export default MovementChart;
