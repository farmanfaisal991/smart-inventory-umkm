function Button({
  children,
  loading = false,
  disabled = false,
  type = "button",
  classname = "",
  ...props
}) {
  const buttonClass = [
    "inline-flex w-full items-center justify-center rounded-lg",
    "bg-emerald-600 px-4 py-3 font-semibold text-white",
    "hover:bg-emerald-700",
    "disabled:cursor-not-allowed disabled:opacity-60",
    classname,
  ].join(" ");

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
