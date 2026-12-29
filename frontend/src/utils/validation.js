// Aturan yang sama dengan validasi backend, dipakai bersama oleh form.

export const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// Sama dengan App\Rules\PhoneNumber.
export const PHONE_PATTERN = /^[0-9+\-\s()]{8,20}$/;

export const PHONE_MESSAGE =
  "Nomor telepon hanya boleh berisi angka, spasi, +, -, dan tanda kurung (8–20 karakter).";

// Sama dengan Password::defaults() di backend. null jika password memenuhi aturan.
export function passwordError(password) {
  if (password.length < 8) {
    return "Password minimal 8 karakter.";
  }

  if (!/[A-Za-z]/.test(password) || !/\d/.test(password)) {
    return "Password harus mengandung huruf dan angka.";
  }

  return null;
}
