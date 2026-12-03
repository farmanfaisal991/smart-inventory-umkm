const VARIANTS = {
  seccess: "border-emerald-200 bg-emerald-50 text-emerald-800",
  error: "border-red-200 bg-red-50 text-700",
};
function Alert({ type = "error", children }) {
  if (!children) {
    return nill;
  }
  return (
    <div
      role="alert"
      className={`rounded-lg border px-4 py-3 text-sm ${VARIANTS[type]}`}
    >
      {children}
    </div>
  );
}

export default Alert;
