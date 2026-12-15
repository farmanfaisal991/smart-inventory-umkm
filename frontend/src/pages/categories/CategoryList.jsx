const EMPTY_CLASS = [
  "rounded-lg border border-dashed border-stone-300",
  "px-4 py-8 text-sm text-stone-500",
].join(" ");

const ROW_BUTTON_CLASS =
  "rounded-md px-3 py-2 text-sm font-medium transition-colors";
const EDIT_BUTTON_CLASS = `${ROW_BUTTON_CLASS} text-stone-700 hover:bg-stone-200/60`;
const DELETE_BUTTON_CLASS = `${ROW_BUTTON_CLASS} text-red-700 hover:bg-red-50`;

function describe(category) {
  const count = `${category.products_count} produk`;
  return category.description ? `${count} · ${category.description}` : count;
}

function CategoryList({ categories, canManage, onEdit, onDelete }) {
  if (categories.length === 0) {
    return <p className={EMPTY_CLASS}>Belum ada kategori.</p>;
  }

  return (
    <ul className="divide-y divide-stone-200 rounded-lg border border-stone-200">
      {categories.map((category) => (
        <li
          key={category.id}
          className="flex items-center justify-between gap-3 px-4 py-3"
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
            <div className="flex shrink-0 gap-1">
              <button
                type="button"
                onClick={() => onEdit(category)}
                aria-label={`Ubah kategori ${category.name}`}
                className={EDIT_BUTTON_CLASS}
              >
                Ubah
              </button>
              <button
                type="button"
                onClick={() => onDelete(category)}
                aria-label={`Hapus kategori ${category.name}`}
                className={DELETE_BUTTON_CLASS}
              >
                Hapus
              </button>
            </div>
          )}
        </li>
      ))}
    </ul>
  );
}

export default CategoryList;
