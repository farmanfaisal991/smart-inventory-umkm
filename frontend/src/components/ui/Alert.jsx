const VARIANTS = {
  success: "border-accent-200 bg-accent-50 text-accent-800",
  error: "border-red-200 bg-red-50 text-red-800",
};

function Alert({ type = "error", children }) {
  if (!children) {
    return null;
  }

  return (
    <div
      role="alert"
      className={`rounded-md border px-3 py-2.5 text-sm ${VARIANTS[type]}`}
    >
      {children}
    </div>
  );
}

export default Alert;
