import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useRef, useState } from "react";
import { BUSINESS_QUERY_KEY, updateBusiness } from "../../api/business";
import Alert from "../../components/ui/Alert";
import Button from "../../components/ui/Button";
import SelectField from "../../components/ui/SelectField";
import TextareaField from "../../components/ui/TextareaField";
import TextField from "../../components/ui/TextField";
import useAuth from "../../hooks/useAuth";
import { getErrorMessage, getFieldErrors } from "../../utils/apiErrors";
import { formatQuantity, parseNumberInput } from "../../utils/format";
import {
  EMAIL_PATTERN,
  PHONE_MESSAGE,
  PHONE_PATTERN,
} from "../../utils/validation";

// Sama dengan BusinessRequest::TIMEZONES di backend.
const TIMEZONE_OPTIONS = [
  { value: "Asia/Jakarta", label: "WIB (Waktu Indonesia Barat)" },
  { value: "Asia/Makassar", label: "WITA (Waktu Indonesia Tengah)" },
  { value: "Asia/Jayapura", label: "WIT (Waktu Indonesia Timur)" },
];

const FIELD_ORDER = [
  "name",
  "phone",
  "email",
  "address",
  "timezone",
  "default_minimum_stock",
];

const SECTION_CLASS = "space-y-4 rounded-lg border border-stone-200 p-4";
const SECTION_TITLE_CLASS = "text-sm font-medium text-stone-900";

function initialForm(business) {
  return {
    name: business.name ?? "",
    phone: business.phone ?? "",
    email: business.email ?? "",
    address: business.address ?? "",
    timezone: business.timezone,
    default_minimum_stock: formatQuantity(business.default_minimum_stock),
  };
}

function validate(form) {
  const errors = {};

  if (!form.name.trim()) {
    errors.name = "Nama toko wajib diisi.";
  }

  const phone = form.phone.trim();
  if (phone && !PHONE_PATTERN.test(phone)) {
    errors.phone = PHONE_MESSAGE;
  }

  const email = form.email.trim();
  if (email && !EMAIL_PATTERN.test(email)) {
    errors.email = "Format email tidak valid, mis. nama@toko.com.";
  }

  const minimum = parseNumberInput(form.default_minimum_stock);
  if (form.default_minimum_stock.trim() === "") {
    errors.default_minimum_stock = "Stok minimum bawaan wajib diisi.";
  } else if (minimum === null) {
    errors.default_minimum_stock = "Isi dengan angka 0 atau lebih, mis. 5.";
  }

  return errors;
}

// Kolom opsional yang dikosongkan dikirim sebagai null agar ikut terhapus.
function toPayload(form) {
  return {
    name: form.name.trim(),
    phone: form.phone.trim() || null,
    email: form.email.trim().toLowerCase() || null,
    address: form.address.trim() || null,
    timezone: form.timezone,
    default_minimum_stock: parseNumberInput(form.default_minimum_stock),
  };
}

/**
 * Form profil toko dan pengaturan yang berlaku untuk semua pengguna.
 * Setelah disimpan, data toko di sesi ikut diperbarui (nama di sidebar, zona waktu).
 */
function BusinessForm({ business }) {
  const queryClient = useQueryClient();
  const { updateSession } = useAuth();
  const formRef = useRef(null);
  const [form, setForm] = useState(() => initialForm(business));
  const [fieldErrors, setFieldErrors] = useState({});
  const [errorMessage, setErrorMessage] = useState("");
  const [successMessage, setSuccessMessage] = useState("");

  function focusFirstError(errors) {
    const firstField = FIELD_ORDER.find((field) => errors[field]);

    if (firstField) {
      formRef.current?.elements.namedItem(firstField)?.focus();
    }
  }

  const saveMutation = useMutation({
    mutationFn: updateBusiness,
    onSuccess: (result) => {
      queryClient.setQueryData(BUSINESS_QUERY_KEY, result.data);
      updateSession({ business: result.data });
      // Zona waktu menentukan "hari ini" di Beranda, laporan, dan riwayat.
      queryClient.invalidateQueries();
      setForm(initialForm(result.data));
      setSuccessMessage(result.message);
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
    setSuccessMessage("");
  }

  function handleSubmit(event) {
    event.preventDefault();
    setErrorMessage("");
    setSuccessMessage("");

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
      className="space-y-4"
    >
      <section className={SECTION_CLASS}>
        <h2 className={SECTION_TITLE_CLASS}>Profil toko</h2>

        <TextField
          label="Nama toko"
          name="name"
          value={form.name}
          onChange={handleChange}
          error={fieldErrors.name}
          maxLength={150}
          autoComplete="organization"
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
            maxLength={20}
          />
          <TextField
            label="Email toko (opsional)"
            name="email"
            type="email"
            value={form.email}
            onChange={handleChange}
            error={fieldErrors.email}
            maxLength={150}
          />
        </div>
        <TextareaField
          label="Alamat (opsional)"
          name="address"
          value={form.address}
          onChange={handleChange}
          error={fieldErrors.address}
          maxLength={500}
          rows={3}
        />
      </section>

      <section className={SECTION_CLASS}>
        <h2 className={SECTION_TITLE_CLASS}>Waktu dan stok</h2>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <SelectField
              label="Zona waktu"
              name="timezone"
              value={form.timezone}
              onChange={handleChange}
              error={fieldErrors.timezone}
              options={TIMEZONE_OPTIONS}
            />
            <p className="mt-1.5 text-sm text-stone-500">
              Menentukan tanggal &quot;hari ini&quot; untuk transaksi, Beranda,
              dan laporan.
            </p>
          </div>
          <TextField
            label="Stok minimum bawaan"
            name="default_minimum_stock"
            value={form.default_minimum_stock}
            onChange={handleChange}
            error={fieldErrors.default_minimum_stock}
            hint="Dipakai untuk produk baru yang stok minimumnya dikosongkan. Produk yang sudah ada tidak berubah."
            inputMode="decimal"
            autoComplete="off"
          />
        </div>
      </section>

      <Alert type="error">{errorMessage}</Alert>
      <Alert type="success">{successMessage}</Alert>

      <div className="sm:flex sm:justify-end">
        <Button
          type="submit"
          className="sm:w-40"
          loading={saveMutation.isPending}
        >
          Simpan
        </Button>
      </div>
    </form>
  );
}

export default BusinessForm;
