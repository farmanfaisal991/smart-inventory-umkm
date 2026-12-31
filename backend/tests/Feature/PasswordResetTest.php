<?php

namespace Tests\Feature;

use App\Models\Business;
use App\Models\User;
use Illuminate\Auth\Notifications\ResetPassword;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Notification;
use Illuminate\Support\Facades\Password;
use Tests\TestCase;

/**
 * Lupa password lewat email: tautan ke frontend, jawaban yang tidak membocorkan akun,
 * token sekali pakai yang kedaluwarsa, dan penutupan semua sesi setelah reset.
 */
class PasswordResetTest extends TestCase
{
    use RefreshDatabase;

    private const SENT_MESSAGE = 'Jika email terdaftar, tautan untuk membuat password baru sudah dikirim. '
        .'Periksa kotak masuk atau folder spam.';

    public function test_reset_link_email_points_to_frontend_page(): void
    {
        Notification::fake();
        config(['app.frontend_url' => 'https://inventori.test']);
        $user = User::factory()->create(['email' => 'budi@toko.test']);

        $this->postJson('/api/v1/auth/forgot-password', ['email' => ' Budi@Toko.test '])
            ->assertOk()
            ->assertJsonPath('message', self::SENT_MESSAGE);

        Notification::assertSentTo($user, ResetPassword::class, function (ResetPassword $notification) use ($user) {
            $mail = $notification->toMail($user);

            return $mail->subject === 'Atur ulang password'
                && str_starts_with($mail->actionUrl, "https://inventori.test/reset-password?token={$notification->token}")
                && str_contains($mail->actionUrl, 'email=budi%40toko.test');
        });
    }

    public function test_unknown_email_gets_the_same_answer_without_email(): void
    {
        Notification::fake();

        $this->postJson('/api/v1/auth/forgot-password', ['email' => 'tidak.ada@toko.test'])
            ->assertOk()
            ->assertJsonPath('message', self::SENT_MESSAGE);

        Notification::assertNothingSent();
    }

    public function test_password_is_reset_and_all_sessions_are_closed(): void
    {
        $business = Business::factory()->create();
        $owner = $business->owner;
        $owner->createToken('hp');
        $owner->createToken('laptop');
        $token = Password::createToken($owner);

        $this->postJson('/api/v1/auth/reset-password', [
            'token' => $token,
            'email' => strtoupper($owner->email),
            'password' => 'passwordBaru1',
            'password_confirmation' => 'passwordBaru1',
        ])
            ->assertOk()
            ->assertJsonPath('message', 'Password berhasil diubah. Silakan masuk dengan password baru.');

        $this->assertTrue(Hash::check('passwordBaru1', $owner->fresh()->password));
        $this->assertSame(0, $owner->tokens()->count());
        $this->assertDatabaseMissing('password_reset_tokens', ['email' => $owner->email]);
        $this->assertDatabaseHas('activity_logs', [
            'business_id' => $business->id,
            'user_id' => $owner->id,
            'action' => 'auth.password_reset',
        ]);

        $this->postJson('/api/v1/auth/login', ['email' => $owner->email, 'password' => 'passwordBaru1'])
            ->assertOk();
    }

    public function test_wrong_used_or_expired_token_is_rejected(): void
    {
        $user = User::factory()->create(['email' => 'budi@toko.test']);
        $token = Password::createToken($user);
        $payload = fn (string $token) => [
            'token' => $token,
            'email' => 'budi@toko.test',
            'password' => 'passwordBaru1',
            'password_confirmation' => 'passwordBaru1',
        ];

        $this->postJson('/api/v1/auth/reset-password', $payload('token-salah'))
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['token']);

        $this->travel(61)->minutes();

        $this->postJson('/api/v1/auth/reset-password', $payload($token))
            ->assertUnprocessable()
            ->assertJsonValidationErrors([
                'token' => 'Tautan tidak valid atau sudah kedaluwarsa. Minta tautan baru dari halaman Lupa password.',
            ]);

        $this->assertFalse(Hash::check('passwordBaru1', $user->fresh()->password));
    }

    public function test_token_can_only_be_used_once(): void
    {
        $user = User::factory()->create(['email' => 'budi@toko.test']);
        $token = Password::createToken($user);
        $payload = [
            'token' => $token,
            'email' => 'budi@toko.test',
            'password' => 'passwordBaru1',
            'password_confirmation' => 'passwordBaru1',
        ];

        $this->postJson('/api/v1/auth/reset-password', $payload)->assertOk();

        $this->postJson('/api/v1/auth/reset-password', [
            ...$payload,
            'password' => 'passwordLain2',
            'password_confirmation' => 'passwordLain2',
        ])->assertUnprocessable();

        $this->assertTrue(Hash::check('passwordBaru1', $user->fresh()->password));
    }

    public function test_new_password_follows_password_rules(): void
    {
        $user = User::factory()->create(['email' => 'budi@toko.test']);

        $this->postJson('/api/v1/auth/reset-password', [
            'token' => Password::createToken($user),
            'email' => 'budi@toko.test',
            'password' => 'pendek',
            'password_confirmation' => 'berbeda',
        ])
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['password']);
    }

    public function test_forgot_password_is_rate_limited(): void
    {
        Notification::fake();

        for ($attempt = 0; $attempt < 5; $attempt++) {
            $this->postJson('/api/v1/auth/forgot-password', ['email' => "orang{$attempt}@toko.test"])->assertOk();
        }

        $this->postJson('/api/v1/auth/forgot-password', ['email' => 'orang6@toko.test'])
            ->assertTooManyRequests();
    }
}
