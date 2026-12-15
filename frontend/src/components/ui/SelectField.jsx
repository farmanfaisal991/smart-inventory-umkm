import { useId } from "react";

/**
 * Dropdown berlabel untuk form dan filter.
 * Tampilan: label di atas, kotak pilihan, dan pesan error merah di bawahnya.
 * options: [{ value, label }]
 */
function SelectField({ label, options, error, ...selectProps }) {
  const id = useId();
  const errorId = `${id}-error`;

  const selectClass = [
    "mt-1.5 block w-full rounded-md border bg-white px-3 py-2.5",
    "text-base text-stone-900 outline-none transition-colors focus:ring-1",
    error
      ? "border-red-300 focus:border-red-600 focus:ring-red-600"
      : "border-stone-300 focus:border-stone-900 focus:ring-stone-900",
  ].join(" ");

  return (
    <div>
      {/* Label di atas kotak pilihan */}
      <label htmlFor={id} className="block text-sm font-medium text-stone-700">
        {label}
      </label>

      {/* Kotak pilihan */}
      <select
        id={id}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? errorId : undefined}
        className={selectClass}
        {...selectProps}
      >
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>

      {/* Pesan error di bawah kotak pilihan (jika ada) */}
      {error && (
        <p id={errorId} className="mt-1.5 text-sm text-red-700">
          {error}
        </p>
      )}
    </div>
  );
}

export default SelectField;
