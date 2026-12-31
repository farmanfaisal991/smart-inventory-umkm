import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useRef, useState } from "react";
import {
  createCustomer,
  CUSTOMERS_QUERY_KEY,
  customerDetailKey,
  updateCustomer,
} from "../../api/customers";
import Alert from "../../components/ui/Alert";
import Button from "../../components/ui/Button";
import TextareaField from "../../components/ui/TextareaField";
import TextField from "../../components/ui/TextField";
import { getErrorMessage, getFieldErrors } from "../../utils/apiErrors";
import { formatQuantity, parseNumberInput } from "../../utils/format";
import { PHONE_MESSAGE, PHONE_PATTERN } from "../../utils/validation";

// Urutan kolom di layar; dipakai untuk fokus ke kolom salah yang paling atas.
const FIELD_ORDER = ["name", "phone", "credit_limit", "address", "notes"];

const SECTION_CLASS =
  "space-y-4 rounded-2xl border border-stone-200/80 bg-white p-5 shadow-sm";
const SECTION_TITLE_CLASS = "text-sm font-semibold text-stone-900";

// customer bernilai null untuk tambah, berisi data pelanggan untuk ubah.
function initialForm(customer) {
  return {
    name: customer?.name ?? "",
    phone: customer?.phone ?? "",
    credit_limit:
      customer?.credit_limit != null ? formatQuantity(customer.credit_limit) : "",
    address: customer?.address ?? "",
    notes: customer?.notes ?? "",
  };
}

function validate(form) {
  const errors = {};

  if (!form.name.trim()) {
    errors.name = "Nama pelanggan wajib diisi.";
  }

  const phone = form.phone.trim();
  if (phone && !PHONE_PATTERN.test(phone)) {
    errors.phone = PHONE_MESSAGE;
  }

  if (form.credit_limit.trim() && parseNumberInput(form.credit_limit) === null) {
    errors.credit_limit = "Isi dengan angka, mis. 500.000, atau kosongkan.";
  }

  return errors;
}

// Kolom opsional yang dikosongkan dikirim null; batas kasbon kosong = tanpa batas.
function toPayload(form) {
  return {
    name: form.name.trim(),
    phone: form.phone.trim() || null,
    credit_limit: parseNumberInput(form.credit_limit) || null,
    address: form.address.trim() || null,
    notes: form.notes.trim() || null,
  };
}

function CustomerForm({ customer = null, onCancel, onSaved }) {
  const isEdit = customer !== null;
  const queryClient = useQueryClient();
  const formRef = useRef(null);
  const [form, setForm] = useState(() => initialForm(customer));
  const [fieldErrors, setFieldErrors] = useState({});
  const [errorMessage, setErrorMessage] = useState("");

  function focusFirstError(errors) {
    const firstField = FIELD_ORDER.find((field) => errors[field]);

    if (firstField) {
      formRef.current?.elements.namedItem(firstField)?.focus();
    }
  }

  const saveMutation = useMutation({
    mutationFn: (payload) =>
      isEdit ? updateCustomer(customer.id, payload) : createCustomer(payload),
    onSuccess: (result) => {
      queryClient.invalidateQueries({ queryKey: CUSTOMERS_QUERY_KEY });
      queryClient.setQueryData(customerDetailKey(result.data.id), result.data);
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
        <h2 className={SECTION_TITLE_CLASS}>Informasi pelanggan</h2>

        <TextField
          label="Nama pelanggan"
          name="name"
          value={form.name}
          onChange={handleChange}
          error={fieldErrors.name}
          placeholder="Mis. Bu Sari"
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
            hint="Dipakai tombol WhatsApp untuk mengingatkan kasbon."
            maxLength={20}
            autoComplete="off"
          />
          <TextField
            label="Batas kasbon (opsional)"
            name="credit_limit"
            inputMode="decimal"
            value={form.credit_limit}
            onChange={handleChange}
            error={fieldErrors.credit_limit}
            hint="Total utang maksimal, mis. 500.000. Kosongkan jika tanpa batas."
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
          rows={2}
        />

        <TextareaField
          label="Catatan (opsional)"
          name="notes"
          value={form.notes}
          onChange={handleChange}
          error={fieldErrors.notes}
          placeholder="Mis. biasa bayar tiap tanggal 1."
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

export default CustomerForm;
