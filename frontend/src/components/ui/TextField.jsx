import { useId } from "react";

function TextField({ label, error, hint, endAdornment, ...inputProps }) {
  const id = useId();
  const messageId = `${id}-message`;
  // Pesan error menggantikan teks bantuan selama isian masih salah.
  const message = error || hint;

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
      <label htmlFor={id} className="block text-sm font-medium text-stone-700">
        {label}
      </label>

      <div className="relative mt-1.5">
        <input
          id={id}
          aria-invalid={Boolean(error)}
          aria-describedby={message ? messageId : undefined}
          className={inputClass}
          {...inputProps}
        />
        {endAdornment && (
          <div className="absolute inset-y-0 right-0 flex items-center">
            {endAdornment}
          </div>
        )}
      </div>

      {message && (
        <p
          id={messageId}
          className={`mt-1.5 text-sm ${error ? "text-red-700" : "text-stone-500"}`}
        >
          {message}
        </p>
      )}
    </div>
  );
}

export default TextField;
