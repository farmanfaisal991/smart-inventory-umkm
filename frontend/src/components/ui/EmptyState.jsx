const EMPATY_CLASS = [
  "rounded-lg border border-dashed border-stone-300",
  "px-4 py-8 text-sm text-stone-500",
].join(" ");

// Kotak bergaris putus-putus untuk data yang kosong atau tidak ditemukan.
function EmptyState({ children }) {
  return <p className={EMPATY_CLASS}>{children}</p>;
}

export default EmptyState;
