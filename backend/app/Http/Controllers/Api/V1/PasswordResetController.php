<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Requests\Auth\ForgotPasswordRequest;
use App\Http\Requests\Auth\ResetPasswordRequest;
use App\Models\User;
use App\Services\ActivityLogger;
use Illuminate\Auth\Events\PasswordReset;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\Password;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;
use Symfony\Component\Mailer\Exception\TransportExceptionInterface;

/**
 * Lupa password lewat email.
 *
 * Tautan di email membuka halaman /reset-password di frontend (FRONTEND_URL, lihat
 * AppServiceProvider). Token berlaku 60 menit (config/auth.php) dan hanya bisa dipakai sekali.
 */
class PasswordResetController extends Controller
{
    /**
     * POST /api/v1/auth/forgot-password
     *
     * Jawaban selalu sama, baik email terdaftar maupun tidak, agar daftar akun tidak bisa ditebak.
     */
    public function forgot(ForgotPasswordRequest $request): JsonResponse
    {
        try {
            Password::sendResetLink($request->only('email'));
        } catch (TransportExceptionInterface $exception) {
            report($exception);

            return response()->json([
                'message' => 'Email belum dapat dikirim. Silakan coba beberapa saat lagi.',
            ], 503);
        }

        return response()->json([
            'message' => 'Jika email terdaftar, tautan untuk membuat password baru sudah dikirim. '
                .'Periksa kotak masuk atau folder spam.',
        ]);
    }

    /**
     * POST /api/v1/auth/reset-password
     *
     * Setelah password diganti, semua sesi login akun ini ditutup.
     */
    public function reset(ResetPasswordRequest $request): JsonResponse
    {
        $status = Password::reset(
            $request->only('email', 'password', 'token'),
            function (User $user, string $password) {
                $user->forceFill([
                    'password' => $password, // di-hash oleh cast 'hashed' pada User
                    'remember_token' => Str::random(60),
                ])->save();

                $user->tokens()->delete();

                if ($user->currentBusiness) {
                    ActivityLogger::log('auth.password_reset', 'Mengatur ulang password lewat email', $user,
                        business: $user->currentBusiness, user: $user);
                }

                event(new PasswordReset($user));
            },
        );

        if ($status !== Password::PASSWORD_RESET) {
            throw ValidationException::withMessages([
                'token' => 'Tautan tidak valid atau sudah kedaluwarsa. Minta tautan baru dari halaman Lupa password.',
            ]);
        }

        return response()->json([
            'message' => 'Password berhasil diubah. Silakan masuk dengan password baru.',
        ]);
    }
}
