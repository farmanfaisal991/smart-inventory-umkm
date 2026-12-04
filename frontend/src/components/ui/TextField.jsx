import { useId } from "react";

function TextField({ label, error, endAdornment, ...inputProps }) {
  const id = useId();
  const errorId = `${id}-error`;

  const inputClass = [
    "block w-full rounded-md border bg-white px-3 py-2.5",
    "text-base text-stone-900 outline-none transition-colors",
    "placeholder:text-stone-400 focus:ring-1",
    endAdornment ? "pr-11" : "",
    error
      ? "border-red-300 focus:border-red-600 focus:ring-red-600"
      : "border-stone-300 focus:border-stone-900 focus:ring-stone-900",
  ].join(" ");

  return (
    <div>
      <label
        htmlFor={id}
        className="block text-sm font-medium text-stone-700"
      >
        {label}
      </label>

      <div className="relative mt-1.5">
        <input
          id={id}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? errorId : undefined}
          className={inputClass}
          {...inputProps}
        />
        {endAdornment && (
          <div className="absolute inset-y-0 right-0 flex items-center">
            {endAdornment}
          </div>
        )}
      </div>

      {error && (
        <p id={errorId} className="mt-1.5 text-sm text-red-700">
          {error}
        </p>
      )}
    </div>
  );
}

export default TextField;