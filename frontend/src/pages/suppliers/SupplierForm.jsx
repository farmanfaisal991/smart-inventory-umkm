import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useRef, useState } from "react";
import {
  createSupplier,
  SUPPLIERS_QUERY_KEY,
  supplierDetailKey,
  updateSupplier,
} from "../../api/suppliers";
import Alert from "../../components/ui/Alert";
import Button from "../../components/ui/Button";
import TextareaField from "../../components/ui/TextareaField";
import TextField from "../../components/ui/TextField";
import { getErrorMessage, getFieldErrors } from "../../utils/apiErrors";

// Urutan kolom di layar; dipakai untuk fokus ke kolom salah yang paling atas.
const FIELD_ORDER = [
  "name",
  "contact_name",
  "phone",
  "email",
  "address",
  "notes",
];

// Sama dengan aturan backend (App\Rules\PhoneNumber).
const PHONE_PATTERN = /^[0-9+\-\s()]{8,20}$/;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const SECTION_CLASS = "space-y-4 rounded-lg border border-stone-200 p-4";
const SECTION_TITLE_CLASS = "text-sm font-medium text-stone-900";

// supplier bernilai null untuk tambah, berisi data supplier untuk ubah.
function initialForm(supplier) {
  return {
    name: supplier?.name ?? "",
    contact_name: supplier?.contact_name ?? "",
    phone: supplier?.phone ?? "",
    email: supplier?.email ?? "",
    address: supplier?.address ?? "",
    notes: supplier?.notes ?? "",
  };
}

function validate(form) {
  const errors = {};

  if (!form.name.trim()) {
    errors.name = "Nama supplier wajib diisi.";
  }

  const phone = form.phone.trim();
  if (phone && !PHONE_PATTERN.test(phone)) {
    errors.phone =
      "Nomor telepon hanya boleh berisi angka, spasi, +, -, dan tanda kurung (8–20 karakter).";
  }

  const email = form.email.trim();
  if (email && !EMAIL_PATTERN.test(email)) {
    errors.email = "Format email tidak valid, mis. nama@toko.com.";
  }

  return errors;
}

// Kolom opsional yang dikosongkan dikirim sebagai null agar ikut terhapus saat diubah.
function toPayload(form) {
  return {
    name: form.name.trim(),
    contact_name: form.contact_name.trim() || null,
    phone: form.phone.trim() || null,
    email: form.email.trim().toLowerCase() || null,
    address: form.address.trim() || null,
    notes: form.notes.trim() || null,
  };
}

function SupplierForm({ supplier = null, onCancel, onSaved }) {
  const isEdit = supplier !== null;
  const queryClient = useQueryClient();
  const formRef = useRef(null);
  const [form, setForm] = useState(() => initialForm(supplier));
  const [fieldErrors, setFieldErrors] = useState({});
  const [errorMessage, setErrorMessage] = useState("");

  // Di HP, kolom yang salah bisa berada di luar layar; fokus membuatnya terlihat.
  function focusFirstError(errors) {
    const firstField = FIELD_ORDER.find((field) => errors[field]);

    if (firstField) {
      formRef.current?.elements.namedItem(firstField)?.focus();
    }
  }

  const saveMutation = useMutation({
    mutationFn: (payload) =>
      isEdit ? updateSupplier(supplier.id, payload) : createSupplier(payload),
    onSuccess: (result) => {
      queryClient.invalidateQueries({ queryKey: SUPPLIERS_QUERY_KEY });
      // Halaman detail langsung tampil tanpa memuat ulang dari server.
      queryClient.setQueryData(supplierDetailKey(result.data.id), result.data);
      onSaved(result.data, result.message);
    },
    onError: (error) => {
      const serverErrors = getFieldErrors(error);
      setFieldErrors(serverErrors);

      if (Object.keys(serverErrors).length === 0) {
        setErrorMessage(getErrorMessage(error));
      }

      focusFirstError(serverErrors);
    },
  });

  function handleChange(event) {
    const { name, value } = event.target;
    setForm((current) => ({ ...current, [name]: value }));
    setFieldErrors((current) => ({ ...current, [name]: undefined }));
  }

  function handleSubmit(event) {
    event.preventDefault();
    setErrorMessage("");

    const errors = validate(form);
    setFieldErrors(errors);

    if (Object.keys(errors).length > 0) {
      focusFirstError(errors);
      return;
    }

    saveMutation.mutate(toPayload(form));
  }

  return (
    <form
      ref={formRef}
      onSubmit={handleSubmit}
      noValidate
      className="max-w-2xl space-y-4"
    >
      <section className={SECTION_CLASS}>
        <h2 className={SECTION_TITLE_CLASS}>Informasi supplier</h2>

        <TextField
          label="Nama supplier"
          name="name"
          value={form.name}
          onChange={handleChange}
          error={fieldErrors.name}
          maxLength={150}
          autoComplete="organization"
        />

        <TextField
          label="Nama kontak (opsional)"
          name="contact_name"
          value={form.contact_name}
          onChange={handleChange}
          error={fieldErrors.contact_name}
          hint="Orang yang dihubungi saat memesan barang."
          maxLength={100}
          autoComplete="off"
        />

        <div className="grid gap-4 sm:grid-cols-2">
          <TextField
            label="Telepon (opsional)"
            name="phone"
            type="tel"
            inputMode="tel"
            value={form.phone}
            onChange={handleChange}
            error={fieldErrors.phone}
            hint="Mis. 0812-3456-7890. Dipakai tombol Telepon dan WhatsApp."
            maxLength={20}
            autoComplete="off"
          />
          <TextField
            label="Email (opsional)"
            name="email"
            type="email"
            value={form.email}
            onChange={handleChange}
            error={fieldErrors.email}
            maxLength={150}
            autoComplete="off"
          />
        </div>
      </section>

      <section className={SECTION_CLASS}>
        <h2 className={SECTION_TITLE_CLASS}>Alamat dan catatan</h2>

        <TextareaField
          label="Alamat (opsional)"
          name="address"
          value={form.address}
          onChange={handleChange}
          error={fieldErrors.address}
          maxLength={500}
          rows={3}
        />

        <TextareaField
          label="Catatan (opsional)"
          name="notes"
          value={form.notes}
          onChange={handleChange}
          error={fieldErrors.notes}
          placeholder="Mis. jadwal kirim, minimal order, atau cara pembayaran."
          maxLength={1000}
          rows={3}
        />
      </section>

      <Alert type="error">{errorMessage}</Alert>

      <div className="grid grid-cols-2 gap-2 sm:flex sm:justify-end">
        <Button
          variant="secondary"
          className="sm:w-32"
          onClick={onCancel}
          disabled={saveMutation.isPending}
        >
          Batal
        </Button>
        <Button
          type="submit"
          className="sm:w-32"
          loading={saveMutation.isPending}
        >
          Simpan
        </Button>
      </div>
    </form>
  );
}

export default SupplierForm;
