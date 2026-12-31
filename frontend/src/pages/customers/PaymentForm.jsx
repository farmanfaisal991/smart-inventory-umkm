import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import {
  CUSTOMER_LISTS_QUERY_KEY,
  customerDetailKey,
  customerLedgerKey,
  recordPayment,
} from "../../api/customers";
import { DASHBOARD_QUERY_KEY } from "../../api/dashboard";
import Alert from "../../components/ui/Alert";
import Button from "../../components/ui/Button";
import TextField from "../../components/ui/TextField";
import useAuth from "../../hooks/useAuth";
import { getErrorMessage, getFieldErrors } from "../../utils/apiErrors";
import { addDays, todayInTimeZone } from "../../utils/date";
import {
  formatCurrency,
  formatQuantity,
  parseNumberInput,
} from "../../utils/format";
import { createUuid } from "../../utils/uuid";

// Sama dengan batas backend (CustomerPaymentRequest).
const MAX_DAYS_BACK = 30;

function validate(form, balance, dateRange) {
  const errors = {};
  const amount = parseNumberInput(form.amount);

  if (!form.amount.trim()) {
    errors.amount = "Jumlah pembayaran wajib diisi.";
  } else if (amount === null || Number(amount) <= 0) {
    errors.amount = "Isi dengan angka lebih dari 0, mis. 50.000.";
  } else if (Number(amount) > Number(balance)) {
    errors.amount = `Pembayaran melebihi sisa kasbon (${formatCurrency(balance)}).`;
  }

  if (!form.payment_date) {
    errors.payment_date = "Tanggal pembayaran wajib diisi.";
  } else if (form.payment_date > dateRange.max) {
    errors.payment_date = "Tanggal pembayaran tidak boleh melewati hari ini.";
  } else if (form.payment_date < dateRange.min) {
    errors.payment_date = "Tanggal pembayaran paling lama 30 hari ke belakang.";
  }

  return errors;
}

/**
 * Isi dialog Catat pembayaran kasbon. Boleh dicicil; tidak boleh melebihi sisa kasbon.
 * Kode transaksi tetap sama saat Simpan diulang, sehingga pembayaran tidak tercatat dua kali.
 */
function PaymentForm({ customer, onCancel, onSaved }) {
  const queryClient = useQueryClient();
  const { business } = useAuth();
  const today = todayInTimeZone(business.timezone);
  const dateRange = { min: addDays(today, -MAX_DAYS_BACK), max: today };
  const [form, setForm] = useState({ amount: "", payment_date: today, notes: "" });
  const [idempotencyKey] = useState(createUuid);
  const [fieldErrors, setFieldErrors] = useState({});
  const [errorMessage, setErrorMessage] = useState("");

  const saveMutation = useMutation({
    mutationFn: (payload) => recordPayment(customer.id, payload),
    onSuccess: (result) => {
      queryClient.setQueryData(customerDetailKey(customer.id), result.data.customer);
      queryClient.invalidateQueries({ queryKey: customerLedgerKey(customer.id) });
      queryClient.invalidateQueries({ queryKey: CUSTOMER_LISTS_QUERY_KEY });
      queryClient.invalidateQueries({ queryKey: DASHBOARD_QUERY_KEY });
      onSaved(result.message);
    },
    onError: (error) => {
      const serverErrors = getFieldErrors(error);
      setFieldErrors(serverErrors);

      if (Object.keys(serverErrors).length === 0) {
        setErrorMessage(getErrorMessage(error));
      }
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

    const errors = validate(form, customer.balance, dateRange);
    setFieldErrors(errors);

    if (Object.keys(errors).length > 0) {
      return;
    }

    saveMutation.mutate({
      amount: parseNumberInput(form.amount),
      payment_date: form.payment_date,
      notes: form.notes.trim() || null,
      idempotency_key: idempotencyKey,
    });
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-4">
      <div className="flex items-baseline justify-between gap-3 rounded-xl bg-red-50 px-4 py-3">
        <p className="text-sm text-red-800">Sisa kasbon</p>
        <p className="text-lg font-bold text-red-700">
          {formatCurrency(customer.balance)}
        </p>
      </div>

      <div>
        <TextField
          label="Jumlah dibayar"
          name="amount"
          inputMode="decimal"
          value={form.amount}
          onChange={handleChange}
          error={fieldErrors.amount}
          placeholder="Mis. 50.000"
          autoComplete="off"
          autoFocus
        />
        <button
          type="button"
          onClick={() => {
            setForm((current) => ({
              ...current,
              amount: formatQuantity(customer.balance),
            }));
            setFieldErrors((current) => ({ ...current, amount: undefined }));
          }}
          className="mt-1.5 text-sm font-medium text-blue-700 hover:underline"
        >
          Lunasi semua ({formatCurrency(customer.balance)})
        </button>
      </div>

      <TextField
        label="Tanggal pembayaran"
        type="date"
        name="payment_date"
        value={form.payment_date}
        onChange={handleChange}
        error={fieldErrors.payment_date}
        min={dateRange.min}
        max={dateRange.max}
      />

      <TextField
        label="Catatan (opsional)"
        name="notes"
        value={form.notes}
        onChange={handleChange}
        error={fieldErrors.notes}
        placeholder="Mis. transfer BCA atau titip lewat anaknya."
        maxLength={255}
        autoComplete="off"
      />

      <Alert type="error">{errorMessage}</Alert>

      <div className="grid grid-cols-2 gap-2 pt-2">
        <Button
          variant="secondary"
          onClick={onCancel}
          disabled={saveMutation.isPending}
        >
          Batal
        </Button>
        <Button type="submit" loading={saveMutation.isPending}>
          Simpan pembayaran
        </Button>
      </div>
    </form>
  );
}

export default PaymentForm;
