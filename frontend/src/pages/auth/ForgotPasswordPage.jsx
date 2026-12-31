import { useState } from "react";
import { forgotPassword } from "../../api/auth";
import Alert from "../../components/ui/Alert";
import Button from "../../components/ui/Button";
import TextField from "../../components/ui/TextField";
import TextLink from "../../components/ui/TextLink";
import AuthLayout from "../../layouts/AuthLayout";
import { getErrorMessage, getFieldErrors } from "../../utils/apiErrors";
import { EMAIL_PATTERN } from "../../utils/validation";

function validate(email) {
  if (!email.trim()) {
    return "Email wajib diisi.";
  }

  if (!EMAIL_PATTERN.test(email.trim())) {
    return "Format email tidak valid.";
  }

  return "";
}

/**
 * Halaman Lupa password (/forgot-password).
 * Server menjawab sama walaupun email tidak terdaftar, jadi pesan berhasil selalu umum.
 */
function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [fieldError, setFieldError] = useState("");
  const [errorMessage, setErrorMessage] = useState("");
  const [sentMessage, setSentMessage] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();
    setErrorMessage("");

    const error = validate(email);
    setFieldError(error);

    if (error) {
      return;
    }

    setLoading(true);

    try {
      const result = await forgotPassword(email.trim());
      setSentMessage(result.message);
    } catch (requestError) {
      const serverErrors = getFieldErrors(requestError);

      if (serverErrors.email) {
        setFieldError(serverErrors.email);
      } else {
        setErrorMessage(getErrorMessage(requestError));
      }
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthLayout
      title="Lupa password"
      subtitle="Masukkan email akun Anda. Kami kirimkan tautan untuk membuat password baru."
    >
      {sentMessage ? (
        <div className="space-y-4">
          <Alert type="success">{sentMessage}</Alert>
          <p className="text-sm text-stone-500">
            Tautan berlaku 60 menit. Belum menerima email? Tunggu sebentar,
            periksa folder spam, lalu kirim ulang bila perlu.
          </p>
          <Button variant="secondary" onClick={() => setSentMessage("")}>
            Kirim ulang
          </Button>
        </div>
      ) : (
        <form onSubmit={handleSubmit} noValidate className="space-y-4">
          <Alert type="error">{errorMessage}</Alert>

          <TextField
            label="Email"
            name="email"
            type="email"
            autoComplete="email"
            value={email}
            onChange={(event) => {
              setEmail(event.target.value);
              setFieldError("");
            }}
            error={fieldError}
          />

          <Button type="submit" loading={loading}>
            Kirim tautan
          </Button>
        </form>
      )}

      <p className="mt-8 text-sm text-stone-500">
        Ingat password Anda?{" "}
        <TextLink to="/login">Kembali ke halaman masuk</TextLink>
      </p>
    </AuthLayout>
  );
}

export default ForgotPasswordPage;
