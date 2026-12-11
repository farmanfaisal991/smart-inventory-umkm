import { ChevronLeft, ChevronRight } from "lucide-react";

const BUTTON_CLASS = [
  "inline-flex flex-1 items-center justify-center gap-1 rounded-md sm:flex-none",
  "border border-stone-300 px-3 py-2 text-sm font-medium text-stone-800 ",
  "transition-colors hover:bg-stone-200/70",
  "disabled:cursor-not-allowed disabled:opacity-40",
].join(" ");

//meta:objek meta pagination dari API laravel

function Pagination({ meta, itemLabel, disabled = false, onPageChange }) {
  const { current_page: current, last_page: last, total } = meta;

  return (
    <nav
      aria-label="Halaman"
      className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"
    >
      <p className="text-sm text-stone-500">
        Halaman {current} dari {last} · {total} {itemLabel}
      </p>
      {last > 1 && (
        <div className="flex-gap-2">
          <button
            type="button"
            className={BUTTON_CLASS}
            disabled={disabled || current <= 1}
            onClick={() => onPageChange(Math.min(current - 1, last))}
          >
            <ChevronLeft size={16} aria-hidden="true" />
            Sebelumnya
          </button>
          <button
            type="button"
            className={BUTTON_CLASS}
            disabled={disabled || current >= last}
            onClick={() => onPageChange(current + 1)}
          >
            <ChevronRight size={16} aria-hidden="true" />
            Berikutnya
          </button>
        </div>
      )}
    </nav>
  );
}

export default Pagination;
