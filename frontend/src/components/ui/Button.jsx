import { Link } from "react-router";

const VARIANTS = {
  primary: "bg-blue-600 text-white shadow-sm hover:bg-blue-700",
  secondary:
    "border border-stone-300 bg-white text-stone-700 shadow-xs hover:bg-stone-50",
  danger: "bg-red-600 text-white shadow-sm hover:bg-red-700",
  // Untuk latar gelap, mis. tombol Keluar di sidebar.
  onDark: "border border-white/15 bg-white/5 text-slate-200 hover:bg-white/10",
};

function Button({
  children,
  variant = "primary",
  loading = false,
  disabled = false,
  type = "button",
  className = "",
  to,
  href,
  ...props
}) {
  const buttonClass = [
    "inline-flex w-full items-center justify-center rounded-lg",
    "px-4 py-2.5 text-sm font-medium transition-colors",
    "focus-visible:outline-2 focus-visible:outline-offset-2",
    "focus-visible:outline-blue-600",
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

  // Dengan `href`, tombol menjadi tautan biasa, mis. telepon (tel:) atau situs lain.
  if (href) {
    return (
      <a {...props} href={href} className={buttonClass}>
        {children}
      </a>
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
