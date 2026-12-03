import { useId } from "react";

function TextField({ label, error, endAdornment, ...inputProps }) {
  const id = useId();
  const errorId = `${id}-error`;

  const inputClass = [
    "w-full rounded-lg border px-3 py-3 text-base",
    "outline-none focus:ring-2",
    endAdornment ? "pr-12" : "",
    error
      ? "border-red-400 focus:ring-red-100"
      : "border-slate-300 focus:border-emerald-500 focus:ring-emerald-100",
  ].join(" ");

  return (
    <div>
      <label htmlFor={id} className="block text-sm font-medium text-slate-700">
        {label}
      </label>
      <div className="relative mt-1">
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
        <p id={errorId} className="mt-1 text-sm text-red-600">
          {error}
        </p>
      )}
    </div>
  );
}

export default TextField;
