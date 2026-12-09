const EMPTY_CLASS = [
  "rounded-lg border border-dashed border-stone-300",
  "px-4 py-8 text-sm text-stone-500",
].join(" ");

const ROW_BUTTON_CLASS = [
  "shrink-0 rounded-md px-3 py-2 text-sm font-medium text-stone-700",
  "transition-colors hover:bg-stone-200/60",
].join(" ");

function describe(category) {
  const count = `${category.products_count} produk`;
  return category.description ? `${count} · ${category.description}` : count;
}

function CategoryList({ categories, canManage, onEdit }) {
  if (categories.length === 0) {
    return <p className={EMPTY_CLASS}>Belum ada kategori.</p>;
  }

  return (
    <ul className="divide-y divide-stone-200 rounded-lg border border-stone-200">
      {categories.map((category) => (
        <li
          key={category.id}
          className="flex items-center justify-between gap-4 px-4 py-3"
        >
          <div className="min-w-0">
            <p className="truncate text-sm font-medium text-stone-900">
              {category.name}
            </p>
            <p className="mt-0.5 truncate text-sm text-stone-500">
              {describe(category)}
            </p>
          </div>

          {canManage && (
            <button
              type="button"
              onClick={() => onEdit(category)}
              aria-label={`Ubah kategori ${category.name}`}
              className={ROW_BUTTON_CLASS}
            >
              Ubah
            </button>
          )}
        </li>
      ))}
    </ul>
  );
}

export default CategoryList;
