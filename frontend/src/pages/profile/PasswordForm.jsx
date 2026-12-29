import { useMutation } from "@tanstack/react-query";
import { useState } from "react";
import { changePassword } from "../../api/auth";
import Alert from "../../components/ui/Alert";
import Button from "../../components/ui/Button";
import PasswordField from "../../components/ui/PasswordField";
import { getErrorMessage, getFieldErrors } from "../../utils/apiErrors";
import { passwordError } from "../../utils/validation";

const SECTION_CLASS = "space-y-4 rounded-lg border border-stone-200 p-4";

const INITIAL_FORM = {
  current_password: "",
  password: "",
  password_confirmation: "",
};

function validate(form) {
  const errors = {};

  if (!form.current_password) {
    errors.current_password = "Password saat ini wajib diisi.";
  }

  const passwordMessage = passwordError(form.password);
  if (passwordMessage) {
    errors.password = passwordMessage;
  } else if (form.password === form.current_password) {
    errors.password = "Password baru harus berbeda dari password saat ini.";
  }

  if (form.password_confirmation !== form.password) {
    errors.password_confirmation = "Konfirmasi password tidak cocok.";
  }

  return errors;
}

// Ganti password sendiri. Perangkat lain yang memakai akun ini otomatis dikeluarkan.
function PasswordForm() {
  const [form, setForm] = useState(INITIAL_FORM);
  const [fieldErrors, setFieldErrors] = useState({});
  const [errorMessage, setErrorMessage] = useState("");
  const [successMessage, setSuccessMessage] = useState("");

  const passwordMutation = useMutation({
    mutationFn: changePassword,
    onSuccess: () => {
      setForm(INITIAL_FORM);
      setSuccessMessage(
        "Password berhasil diganti. Perangkat lain yang memakai akun ini sudah dikeluarkan.",
      );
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
    setSuccessMessage("");
  }

  function handleSubmit(event) {
    event.preventDefault();
    setErrorMessage("");
    setSuccessMessage("");

    const errors = validate(form);
    setFieldErrors(errors);

    if (Object.keys(errors).length > 0) {
      return;
    }

    passwordMutation.mutate(form);
  }

  return (
    <form onSubmit={handleSubmit} noValidate className={SECTION_CLASS}>
      <h2 className="text-sm font-medium text-stone-900">Ganti password</h2>

      <PasswordField
        label="Password saat ini"
        name="current_password"
        value={form.current_password}
        onChange={handleChange}
        error={fieldErrors.current_password}
        autoComplete="current-password"
      />
      <PasswordField
        label="Password baru"
        name="password"
        value={form.password}
        onChange={handleChange}
        error={fieldErrors.password}
        hint="Minimal 8 karakter, berisi huruf dan angka."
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

      <Alert type="error">{errorMessage}</Alert>
      <Alert type="success">{successMessage}</Alert>

      <div className="sm:flex sm:justify-end">
        <Button
          type="submit"
          className="sm:w-48"
          loading={passwordMutation.isPending}
        >
          Ganti password
        </Button>
      </div>
    </form>
  );
}

export default PasswordForm;
