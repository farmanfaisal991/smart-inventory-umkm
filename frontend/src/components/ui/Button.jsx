import { Link } from "react-router";

const VARIANTS = {
  primary: "bg-stone-900 text-stone-50 hover:bg-stone-700",
  secondary: "border border-stone-300 text-stone-800 hover:bg-stone-200/70",
  danger: "bg-red-700 text-stone-50 hover:bg-red-800",
};

function Button({
  children,
  variant = "primary",
  loading = false,
  disabled = false,
  type = "button",
  className = "",
  to,
  ...props
}) {
  const buttonClass = [
    "inline-flex w-full items-center justify-center rounded-md",
    "px-4 py-2.5 text-sm font-medium transition-colors",
    "focus-visible:outline-2 focus-visible:outline-offset-2",
    "focus-visible:outline-stone-900",
    "disabled:cursor-not-allowed disabled:opacity-50",
    VARIANTS[variant],
    className,
  ].join(" ");

  // Dengan `to`, tombol menjadi tautan ke halaman lain dengan tampilan yang sama.
  if (to) {
    return (
      <Link {...props} to={to} className={buttonClass}>
        {children}
      </Link>
    );
  }

  return (
    <button
      {...props}
      type={type}
      disabled={loading || disabled}
      className={buttonClass}
    >
      {loading ? "Memproses..." : children}
    </button>
  );
}

export default Button;