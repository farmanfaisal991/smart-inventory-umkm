import { useState } from "react";
import Alert from "../../components/ui/Alert";
import Button from "../../components/ui/Button";
import PasswordField from "../../components/ui/PasswordField";
import TextField from "../../components/ui/TextField";
import useAuth from "../../hooks/useAuth";
import AuthLayout from "../../layouts/AuthLayout";
import { useLocation, useNavigate } from "react-router";
import TextLink from "../../components/ui/TextLink";
import { getErrorMessage, getFieldErrors } from "../../utils/apiErrors";

const INITIAL_FORM = { email: "", password: "" };

function validate(form) {
  const errors = {};

  if (!form.email.trim()) {
    errors.email = "Email wajib diisi.";
  }
  if (!form.password) {
    errors.password = "Password wajib diisi.";
  }
  return errors;
}

function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [form, setForm] = useState(INITIAL_FORM);
  const [fieldErrors, setFieldErrors] = useState({});
  const [errorMessage, setErrorMessage] = useState("");
  const [loading, setLoading] = useState(false);
  // Pesan dari halaman lain, mis. setelah password baru disimpan.
  const notice = location.state?.notice;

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
      await login(form);
      const redirectTo = location.state?.from?.pathname ?? "/";
      navigate(redirectTo, { replace: true });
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
    <AuthLayout title="Masuk" subtitle="Kelola stok toko Anda dengan mudah">
      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        {!errorMessage && <Alert type="success">{notice}</Alert>}
        <Alert type="error">{errorMessage}</Alert>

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
          autoComplete="current-password"
          value={form.password}
          onChange={handleChange}
          error={fieldErrors.password}
        />

        <div className="flex justify-end">
          <TextLink to="/forgot-password" className="text-sm">
            Lupa password?
          </TextLink>
        </div>

        <Button type="submit" loading={loading}>
          Masuk
        </Button>
      </form>

      <p className="mt-8 text-sm text-stone-500">
        Belum punya akun?{" "}
        <TextLink to="/register">Daftarkan toko Anda</TextLink>
      </p>
    </AuthLayout>
  );
}

export default LoginPage;
