import { useState } from "react";
import { useNavigate, useSearchParams } from "react-router";
import { resetPassword } from "../../api/auth";
import Alert from "../../components/ui/Alert";
import Button from "../../components/ui/Button";
import PasswordField from "../../components/ui/PasswordField";
import TextLink from "../../components/ui/TextLink";
import useAuth from "../../hooks/useAuth";
import AuthLayout from "../../layouts/AuthLayout";
import { getErrorMessage, getFieldErrors } from "../../utils/apiErrors";
import { passwordError } from "../../utils/validation";

const INITIAL_FORM = { password: "", password_confirmation: "" };

function validate(form) {
  const errors = {};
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
 * Halaman buat password baru (/reset-password?token=...&email=...), dibuka dari tautan email.
 * Tidak memakai GuestRoute agar tetap bisa dibuka walaupun browser ini masih login;
 * server menutup semua sesi akun setelah password diganti.
 */
function ResetPasswordPage() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { status, logout } = useAuth();
  const token = searchParams.get("token") ?? "";
  const email = searchParams.get("email") ?? "";

  const [form, setForm] = useState(INITIAL_FORM);
  const [fieldErrors, setFieldErrors] = useState({});
  const [errorMessage, setErrorMessage] = useState("");
  const [linkInvalid, setLinkInvalid] = useState(false);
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
      const result = await resetPassword({ token, email, ...form });

      // Token di browser ini ikut dicabut server; sesi lokal dibersihkan sebelum ke halaman masuk.
      if (status === "authenticated") {
        await logout();
      }

      navigate("/login", { replace: true, state: { notice: result.message } });
    } catch (requestError) {
      const serverErrors = getFieldErrors(requestError);

      if (serverErrors.token || serverErrors.email) {
        setLinkInvalid(true);
        setErrorMessage(serverErrors.token ?? serverErrors.email);
      } else if (Object.keys(serverErrors).length > 0) {
        setFieldErrors(serverErrors);
      } else {
        setErrorMessage(getErrorMessage(requestError));
      }

      setLoading(false);
    }
  }

  if (!token || !email) {
    return (
      <AuthLayout title="Tautan tidak lengkap">
        <p className="text-sm text-stone-600">
          Buka tautan langsung dari email, atau minta tautan baru.
        </p>
        <p className="mt-6 text-sm">
          <TextLink to="/forgot-password">Minta tautan baru</TextLink>
        </p>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout title="Buat password baru" subtitle={`Untuk akun ${email}`}>
      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        <Alert type="error">{errorMessage}</Alert>

        {linkInvalid ? (
          <p className="text-sm">
            <TextLink to="/forgot-password">Minta tautan baru</TextLink>
          </p>
        ) : (
          <>
            <PasswordField
              label="Password baru"
              name="password"
              autoComplete="new-password"
              value={form.password}
              onChange={handleChange}
              error={fieldErrors.password}
              hint="Minimal 8 karakter, berisi huruf dan angka."
            />

            <PasswordField
              label="Ulangi password baru"
              name="password_confirmation"
              autoComplete="new-password"
              value={form.password_confirmation}
              onChange={handleChange}
              error={fieldErrors.password_confirmation}
            />

            <Button type="submit" loading={loading}>
              Simpan password baru
            </Button>
          </>
        )}
      </form>

      <p className="mt-8 text-sm text-stone-500">
        <TextLink to="/login">Kembali ke halaman masuk</TextLink>
      </p>
    </AuthLayout>
  );
}

export default ResetPasswordPage;
