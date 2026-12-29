import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { updateUser, USERS_QUERY_KEY } from "../../api/users";
import Alert from "../../components/ui/Alert";
import Button from "../../components/ui/Button";
import PasswordField from "../../components/ui/PasswordField";
import SelectField from "../../components/ui/SelectField";
import { getErrorMessage, getFieldErrors } from "../../utils/apiErrors";
import { passwordError } from "../../utils/validation";
import { ROLE_DESCRIPTIONS, ROLE_OPTIONS } from "./roles";

function validate(form) {
  const errors = {};

  // Password hanya diperiksa jika diisi (reset password bersifat opsional).
  if (form.password !== "") {
    const passwordMessage = passwordError(form.password);

    if (passwordMessage) {
      errors.password = passwordMessage;
    }

    if (form.password_confirmation !== form.password) {
      errors.password_confirmation = "Konfirmasi password tidak cocok.";
    }
  }

  return errors;
}

function toPayload(form) {
  const payload = { role: form.role, is_active: form.is_active };

  if (form.password !== "") {
    payload.password = form.password;
    payload.password_confirmation = form.password_confirmation;
  }

  return payload;
}

/**
 * Form ubah akses anggota (isi dialog): role, status aktif, dan reset password.
 * Menonaktifkan akun atau mengganti password langsung mengeluarkan akun itu dari semua perangkat.
 */
function MemberEditForm({ member, onCancel, onSaved }) {
  const queryClient = useQueryClient();
  const [form, setForm] = useState({
    role: member.role.value,
    is_active: member.is_active,
    password: "",
    password_confirmation: "",
  });
  const [fieldErrors, setFieldErrors] = useState({});
  const [errorMessage, setErrorMessage] = useState("");

  const updateMutation = useMutation({
    mutationFn: (payload) => updateUser(member.id, payload),
    onSuccess: (result) => {
      queryClient.invalidateQueries({ queryKey: USERS_QUERY_KEY });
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
    const { name, value, type, checked } = event.target;
    setForm((current) => ({
      ...current,
      [name]: type === "checkbox" ? checked : value,
    }));
    setFieldErrors((current) => ({ ...current, [name]: undefined }));
  }

  function handleSubmit(event) {
    event.preventDefault();
    setErrorMessage("");

    const errors = validate(form);
    setFieldErrors(errors);

    if (Object.keys(errors).length > 0) {
      return;
    }

    updateMutation.mutate(toPayload(form));
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-4">
      <p className="text-sm text-stone-500 wrap-anywhere">{member.email}</p>

      <Alert type="error">{errorMessage}</Alert>

      <div>
        <SelectField
          label="Role"
          name="role"
          value={form.role}
          onChange={handleChange}
          error={fieldErrors.role}
          options={ROLE_OPTIONS}
        />
        <p className="mt-1.5 text-sm text-stone-500">
          {ROLE_DESCRIPTIONS[form.role]}
        </p>
      </div>

      <label className="flex items-start gap-3 rounded-md border border-stone-200 px-3 py-2.5 text-sm">
        <input
          type="checkbox"
          name="is_active"
          checked={form.is_active}
          onChange={handleChange}
          className="mt-0.5 size-4 shrink-0 accent-stone-900"
        />
        <span>
          <span className="block font-medium text-stone-900">Akun aktif</span>
          <span className="block text-stone-500">
            Akun nonaktif tidak dapat masuk dan langsung dikeluarkan dari semua
            perangkat.
          </span>
        </span>
      </label>

      <div className="space-y-4 border-t border-stone-200 pt-4">
        <p className="text-sm text-stone-500">
          Reset password (opsional). Kosongkan jika tidak ingin mengganti
          password.
        </p>
        <PasswordField
          label="Password baru"
          name="password"
          value={form.password}
          onChange={handleChange}
          error={fieldErrors.password}
          autoComplete="new-password"
        />
        <PasswordField
          label="Ulangi password baru"
          name="password_confirmation"
          value={form.password_confirmation}
          onChange={handleChange}
          error={fieldErrors.password_confirmation}
          autoComplete="new-password"
        />
      </div>

      <div className="grid grid-cols-2 gap-2 pt-2">
        <Button
          variant="secondary"
          onClick={onCancel}
          disabled={updateMutation.isPending}
        >
          Batal
        </Button>
        <Button type="submit" loading={updateMutation.isPending}>
          Simpan
        </Button>
      </div>
    </form>
  );
}

export default MemberEditForm;
