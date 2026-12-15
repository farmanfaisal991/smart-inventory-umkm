import { useId } from "react";

function TextareaField({ label, error, ...textareaProps }) {
  const id = useId();
  const errorId = `${id}-error`;

  const textareaClass = [
    "mt-1.5 block w-full resize-y rounded-md border bg-white px-3 py-2.5",
    "text-base text-stone-900 outline-none transition-colors",
    "placeholder:text-stone-400 focus:ring-1",
    error
      ? "border-red-300 focus:border-red-600 focus:ring-red-600"
      : "border-stone-300 focus:border-stone-900 focus:ring-stone-900",
  ].join(" ");

  return (
    <div>
      <label htmlFor={id} className="block text-sm font-medium text-stone-700">
        {label}
      </label>
      <textarea
        id={id}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? errorId : undefined}
        className={textareaClass}
        {...textareaProps}
      />
      {error && (
        <p id={errorId} className="mt-1.5 text-sm text-red-700">
          {error}
        </p>
      )}
    </div>
  );
}

export default TextareaField;
