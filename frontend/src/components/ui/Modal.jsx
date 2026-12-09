import { useId, useRef, useEffect } from "react";

const DIALOG_CLASS = [
  "m-auto w-[calc(100%-2rem)] max-w-md rounded-lg border border-stone-200",
  "bg-stone-50 p-0 text-stone-900 backdrop:bg-stone-900/40",
].join(" ");

// Tampilkan isi dialog hanya saat dibuka agar form diinisialisasi ulang setiap kali dialog dibuka.

function Modal({ open, title, onClose, children }) {
  const dialogRef = useRef(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = dialogRef.current;

    if (open && !dialog.open) {
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  function handleCancel(event) {
    event.preventDefault();
    onClose();
  }

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      onCancel={handleCancel}
      className={DIALOG_CLASS}
    >
      {open && (
        <div className="p-6">
          <h2
            id={titleId}
            className="text-lg font-semibold tracking-tight text-stone-900"
          >
            {title}
          </h2>
          <div className="mt-5">{children}</div>
        </div>
      )}
    </dialog>
  );
}

export default Modal;
