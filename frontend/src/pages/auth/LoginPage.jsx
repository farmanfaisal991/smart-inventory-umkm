import { useState } from "react";
import { Link } from "react-router";
import { loginRequest } from "../../api/auth";
import Alert from "../../components/ui/Alert";
import Button from "../../components/ui/Button";
import PasswordField from "../../components/ui/PasswordField";
import TextField from "../../components/ui/TextField";
import AuthLayout from "../../layouts/AuthLayout";
import { getErrorMessage, getFieldErrors } from "../../utils/apiErrors";

const INITIAL_FORM = { email: "", password: "" };

function validdata(form) {
  const errors = {};

  if (!form.email.trim()) {
    errors.email = "Email wajib diisi";
  }
  if (!form.password) {
    errors.password = "Password wajib diisi";
  }
  return errors;
}

function LoginPage() {
  const [form, setForm] = useState(INITIAL_FORM);
  const [fieldErrors, setFieldErrors] = useState({});
  const [message, setMessage] = useState(null);
  const [loading, setLoading] = useState(false);

  function handleChange(event) {
    const { name, value } = event.target;
    setForm((current) => ({ ...current, [name]: value }));
    setFieldErrors((current) => ({ ...current, [name]: undefined }));
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setMessage(null);

    const errors = validdata(form);
    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) {
      return;
    }
    setLoading(true);
    try {
      const data = await loginRequest(form);
      setMessage({
        type: "success",
        text: `Login berhasil sebagai ${data.user.name}
            (${data.role.label}).`,
      });
    } catch (error) {
      const serveErrors = getFieldErrors(error);
      setFieldErrors(serveErrors);
      if (Object.keys(serveErrors).length === 0) {
        setMessage({ type: "error", text: getErrorMessage(error) });
      }
    } finally {
      setLoading(false);
    }
  }
  return (
    <AuthLayout title="Masuk" subtitle="Kelola stok toko Anda dengan mudah :)">
      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        {message && <Alert type={message.type}>{message.text}</Alert>}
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

        <Button type="submit" loading={loading}>
          Masuk
        </Button>
      </form>

      <p className="mt-6 text-center text-sm text-slate-600">
        Belum punya akun?{" "}
        <Link to="/register" className="font-semibold text-emerald-700">
          Daftarkan toko anda
        </Link>
      </p>
    </AuthLayout>
  );
}

export default LoginPage;
