import { useMutation } from "@tanstack/react-query";
import { useState } from "react";
import { updateProfile } from "../../api/auth";
import Alert from "../../components/ui/Alert";
import Button from "../../components/ui/Button";
import TextField from "../../components/ui/TextField";
import useAuth from "../../hooks/useAuth";
import { getErrorMessage, getFieldErrors } from "../../utils/apiErrors";
import { EMAIL_PATTERN } from "../../utils/validation";

const SECTION_CLASS = "space-y-4 rounded-lg border border-stone-200 p-4";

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

  return errors;
}

// Nama dan email akun yang sedang login. Email dipakai untuk masuk.
function ProfileForm() {
  const { user, updateSession } = useAuth();
  const [form, setForm] = useState({ name: user.name, email: user.email });
  const [fieldErrors, setFieldErrors] = useState({});
  const [errorMessage, setErrorMessage] = useState("");
  const [successMessage, setSuccessMessage] = useState("");

  const saveMutation = useMutation({
    mutationFn: updateProfile,
    onSuccess: (result) => {
      updateSession({ user: result.data });
      setForm({ name: result.data.name, email: result.data.email });
      setSuccessMessage(result.message);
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

    saveMutation.mutate({
      name: form.name.trim(),
      email: form.email.trim().toLowerCase(),
    });
  }

  return (
    <form onSubmit={handleSubmit} noValidate className={SECTION_CLASS}>
      <h2 className="text-sm font-medium text-stone-900">Data akun</h2>

      <TextField
        label="Nama"
        name="name"
        value={form.name}
        onChange={handleChange}
        error={fieldErrors.name}
        maxLength={100}
        autoComplete="name"
      />
      <TextField
        label="Email"
        name="email"
        type="email"
        value={form.email}
        onChange={handleChange}
        error={fieldErrors.email}
        hint="Dipakai untuk masuk ke aplikasi."
        maxLength={150}
        autoComplete="email"
      />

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

export default ProfileForm;
