import { Link } from "react-router";

// Latar lembut kartu dan warna kotak ikon.
const COLORS = {
  blue: { card: "from-blue-50", tile: "bg-blue-100 text-blue-600" },
  emerald: { card: "from-emerald-50", tile: "bg-emerald-100 text-emerald-600" },
  violet: { card: "from-violet-50", tile: "bg-violet-100 text-violet-600" },
  sky: { card: "from-sky-50", tile: "bg-sky-100 text-sky-600" },
  amber: { card: "from-amber-50", tile: "bg-amber-100 text-amber-600" },
  rose: { card: "from-rose-50", tile: "bg-rose-100 text-rose-600" },
  teal: { card: "from-teal-50", tile: "bg-teal-100 text-teal-600" },
  orange: { card: "from-orange-50", tile: "bg-orange-100 text-orange-600" },
};

// Warna angka untuk kondisi yang perlu perhatian.
const VALUE_TONES = {
  neutral: "text-stone-900",
  warning: "text-amber-700",
  danger: "text-red-600",
};

// Kartu angka ringkasan; jika `to` diisi, seluruh kartu menjadi tautan.
function StatCard({
  label,
  value,
  caption,
  to,
  icon: Icon,
  color = "blue",
  tone = "neutral",
  className = "",
}) {
  const palette = COLORS[color];
  const cardClass = [
    "block rounded-2xl border border-stone-200/80 bg-linear-to-br to-white p-4 shadow-sm",
    palette.card,
    className,
  ].join(" ");

  // Ikon di atas angka saat kartu sempit; di layar lebar berdampingan.
  const content = (
    <div className="flex flex-col gap-3 xl:flex-row xl:items-start">
      {Icon && (
        <span
          className={`flex size-10 shrink-0 items-center justify-center rounded-xl xl:size-11 ${palette.tile}`}
        >
          <Icon size={22} strokeWidth={1.75} aria-hidden="true" />
        </span>
      )}
      <div className="min-w-0 flex-1">
        <p className="text-sm font-medium text-stone-600">{label}</p>
        <p
          className={`mt-0.5 text-xl font-bold tracking-tight wrap-anywhere sm:text-2xl ${VALUE_TONES[tone]}`}
        >
          {value}
        </p>
        {caption && (
          <div className="mt-1 text-xs text-stone-500">{caption}</div>
        )}
      </div>
    </div>
  );

  if (to) {
    return (
      <Link
        to={to}
        className={`${cardClass} transition hover:-translate-y-0.5 hover:shadow-md`}
      >
        {content}
      </Link>
    );
  }

  return <div className={cardClass}>{content}</div>;
}

export default StatCard;
