import { Link } from "react-router";

const CARD_CLASS = "block rounded-lg border border-stone-200 px-4 py-3";

//warna angka unutk kondisi yang perlu perhatian
const VALUE_TONES = {
  neutral: "text-stone-900",
  warning: "text-amber-700",
  danger: "text-red-700",
};

//kartu angka ringkasan; jika  'to' diisi ,seluruuh kartu menjadi tautan.
function startCard({
  label,
  value,
  caption,
  to,
  tone = "neutral",
  className = "",
}) {
  const content = (
    <>
      <p className="text-sm text-stone-500">{label}</p>
      <p
        className={`mt-1 text-lg font-semibold tracking-tight wrap-anywhere sm:text-xl ${VALUE_TONES[tone]}`}
      >
        {value}
      </p>
      {caption && (
        <div className="mt-0.5 text-xs text-stone-500">{caption}</div>
      )}
    </>
  );

  if (to) {
    return (
      <Link
        to={to}
        className={`${CARD_CLASS} transition-colors hover:bg-stone-200/40 ${className}`}
      >
        {content}
      </Link>
    );
  }

  return <div className={`${CARD_CLASS} ${className}`}>{content}</div>;
}

export default startCard;
