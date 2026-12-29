import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { createUser, USERS_QUERY_KEY } from "../../api/users";
import Alert from "../../components/ui/Alert";
import Button from "../../components/ui/Button";
import PasswordField from "../../components/ui/PasswordField";
import SelectField from "../../components/ui/SelectField";
import TextField from "../../components/ui/TextField";
import { getErrorMessage, getFieldErrors } from "../../utils/apiErrors";
import { EMAIL_PATTERN, passwordError } from "../../utils/validation";
import { ROLE_DESCRIPTIONS, ROLE_OPTIONS } from "./roles";

const INITIAL_FORM = {
  name: "",
  email: "",
  role: "staff",
  password: "",
  password_confirmation: "",
};

function validate(form) {
  const errors = {};

  if (!form.name.trim()) {
    errors.name = "Nama wajib diisi.";
  }

  if (!form.email.trim()) {
    errors.email = "Email wajib diisi.";
  } else if (!EMAIL_PATTERN.test(form.email.trim())) {
    errors.email = "Format email tidak valid, mis. nama@toko.com.";
  }

  const passwordMessage = passwordError(form.password);
  if (passwordMessage) {
    errors.password = passwordMessage;
  }

  if (form.password_confirmation !== form.password) {
    errors.password_confirmation = "Konfirmasi password tidak cocok.";
  }

  return errors;
}

/**
 * Form tambah pengguna (isi dialog). Belum ada layanan email, jadi pemilik menentukan
 * password awal lalu memberikannya langsung kepada pengguna.
 */
function MemberCreateForm({ onCancel, onSaved }) {
  const queryClient = useQueryClient();
  const [form, setForm] = useState(INITIAL_FORM);
  const [fieldErrors, setFieldErrors] = useState({});
  const [errorMessage, setErrorMessage] = useState("");

  const createMutation = useMutation({
    mutationFn: createUser,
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
      return;
    }

    createMutation.mutate({
      ...form,
      name: form.name.trim(),
      email: form.email.trim().toLowerCase(),
    });
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-4">
      <Alert type="error">{errorMessage}</Alert>

      <TextField
        label="Nama"
        name="name"
        value={form.name}
        onChange={handleChange}
        error={fieldErrors.name}
        maxLength={100}
        autoComplete="off"
      />
      <TextField
        label="Email untuk masuk"
        name="email"
        type="email"
        value={form.email}
        onChange={handleChange}
        error={fieldErrors.email}
        maxLength={150}
        autoComplete="off"
      />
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
      <PasswordField
        label="Password awal"
        name="password"
        value={form.password}
        onChange={handleChange}
        error={fieldErrors.password}
        hint="Minimal 8 karakter, berisi huruf dan angka. Pengguna dapat menggantinya di menu Profil."
        autoComplete="new-password"
      />
      <PasswordField
        label="Ulangi password"
        name="password_confirmation"
        value={form.password_confirmation}
        onChange={handleChange}
        error={fieldErrors.password_confirmation}
        autoComplete="new-password"
      />

      <div className="grid grid-cols-2 gap-2 pt-2">
        <Button
          variant="secondary"
          onClick={onCancel}
          disabled={createMutation.isPending}
        >
          Batal
        </Button>
        <Button type="submit" loading={createMutation.isPending}>
          Tambah
        </Button>
      </div>
    </form>
  );
}

export default MemberCreateForm;
