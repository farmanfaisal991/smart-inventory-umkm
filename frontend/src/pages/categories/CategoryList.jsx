const EMPTY_CLASS = [
  "rounded-lg border border-dashed border-stone-300",
  "px-4 py-8 text-sm text-stone-500",
].join(" ");

function CategoryList({ categories }) {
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
            {category.description && (
              <p className="mt-0.5 truncate text-sm text-stone-500">
                {category.description}
              </p>
            )}
          </div>
          <span className="shrink-0 text-sm text-stone-500">
            {category.products_count} produk
          </span>
        </li>
      ))}
    </ul>
  );
}

export default CategoryList;
