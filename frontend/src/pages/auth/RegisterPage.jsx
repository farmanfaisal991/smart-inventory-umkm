import { useState } from "react";
import { useNavigate } from "react-router";
import Alert from "../../components/ui/Alert";
import Button from "../../components/ui/Button";
import PasswordField from "../../components/ui/PasswordField";
import TextField from "../../components/ui/TextField";
import useAuth from "../../hooks/useAuth";
import AuthLayout from "../../layouts/AuthLayout";
import TextLink from "../../components/ui/TextLink";
import { getErrorMessage, getFieldErrors } from "../../utils/apiErrors";

const INITIAL_FORM = {
  business_name: "",
  business_phone: "",
  name: "",
  email: "",
  password: "",
  password_confirmation: "",
};

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_PATTERN = /^[0-9+\-\s()]{8,20}$/;

function validate(form) {
  const errors = {};

  if (!form.business_name.trim()) {
    errors.business_name = "Nama toko wajib diisi.";
  }

  const phone = form.business_phone.trim();
  if (phone && !PHONE_PATTERN.test(phone)) {
    errors.business_phone =
      "Nomor telepon hanya boleh angka, spasi, +, -, dan tanda kurung (8-20 karakter)";
  }

  if (!form.name.trim()) {
    errors.name = "Nama pemilik wajib diisi.";
  }

  if (!form.email.trim()) {
    errors.email = "Email wajib diisi.";
  } else if (!EMAIL_PATTERN.test(form.email.trim())) {
    errors.email = "Format email tidak valid.";
  }

  const hasLetter = /[A-Za-z]/.test(form.password);
  const hasNumber = /\d/.test(form.password);

  if (form.password.length < 8) {
    errors.password = "Password minimal 8 karakter.";
  } else if (!hasLetter || !hasNumber) {
    errors.password = "Password harus mengandung huruf dan angka.";
  }

  if (form.password_confirmation !== form.password) {
    errors.password_confirmation = "Konfirmasi password tidak cocok.";
  }
  return errors;
}

function RegisterPage() {
  const { register } = useAuth();
  const navigate = useNavigate();

  const [form, setForm] = useState(INITIAL_FORM);
  const [fieldErrors, setFieldErrors] = useState({});
  const [errorMessage, setErrorMessage] = useState("");
  const [loading, setLoading] = useState(false);

  function handleChange(event) {
    const { name, value } = event.target;
    setForm((current) => ({ ...current, [name]: value }));
    setFieldErrors((current) => ({ ...current, [name]: undefined }));
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setErrorMessage("");

    const errors = validate(form);
    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) {
      return;
    }

    setLoading(true);
    try {
      await register(form);
      navigate("/", { replace: true });
    } catch (error) {
      const serverErrors = getFieldErrors(error);
      setFieldErrors(serverErrors);
      if (Object.keys(serverErrors).length === 0) {
        setErrorMessage(getErrorMessage(error));
      }
      setLoading(false);
    }
  }

  return (
    <AuthLayout
      title="Daftarkan Toko"
      subtitle="Gratis. Data toko Anda terpisah dan aman."
    >
      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        <Alert type="error">{errorMessage}</Alert>
        <p className="text-xs font-medium uppercase tracking-wide text-stone-500">
          Data toko
        </p>
        <TextField
          label="Nama Toko"
          name="business_name"
          autoComplete="organization"
          value={form.business_name}
          onChange={handleChange}
          error={fieldErrors.business_name}
        />

        <TextField
          label="Nomor telepon toko (opsional)"
          name="business_phone"
          type="tel"
          inputMode="tel"
          autoComplete="tel"
          value={form.business_phone}
          onChange={handleChange}
          error={fieldErrors.business_phone}
        />

        <p className="pt-4 text-xs font-medium uppercase tracking-wide text-stone-500">
          Data pemilik
        </p>

        <TextField
          label="Nama lengkap"
          name="name"
          autoComplete="name"
          value={form.name}
          onChange={handleChange}
          error={fieldErrors.name}
        />

        <TextField
          label="Email"
          name="email"
          type="email"
          autoComplete="email"
          value={form.email}
          onChange={handleChange}
          error={fieldErrors.email}
        />

        <PasswordField
          label="Password"
          name="password"
          autoComplete="new-password"
          value={form.password}
          onChange={handleChange}
          error={fieldErrors.password}
        />

        <PasswordField
          label="Ulangi password"
          name="password_confirmation"
          autoComplete="new-password"
          value={form.password_confirmation}
          onChange={handleChange}
          error={fieldErrors.password_confirmation}
        />

        <Button type="submit" loading={loading}>
          Daftar
        </Button>
      </form>

      <p className="mt-8 text-sm text-stone-500">
        Sudah punya akun? <TextLink to="/login">Masuk</TextLink>
      </p>
    </AuthLayout>
  );
}
export default RegisterPage;
