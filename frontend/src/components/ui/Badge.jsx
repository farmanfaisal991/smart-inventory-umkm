const TONES = {
  neutral: "bg-stone-200/70 text-stone-700",
  success: "bg-accent-50 text-accent-800",
  warning: "bg-amber-100 text-amber-800",
  danger: "bg-red-50 text-red-700",
};

function Badge({ tone = "neutral", children }) {
  return (
    <span
      className={`inline-flex shrink-0 items-center rounded-full px-2 py-0.5 text-xs font-medium ${TONES[tone]}`}
    >
      {children}
    </span>
  );
}

export default Badge;
