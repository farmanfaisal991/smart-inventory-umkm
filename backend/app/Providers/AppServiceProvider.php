<?php

namespace App\Providers;

use App\Models\User;
use App\Support\CurrentBusiness;
use Illuminate\Auth\Notifications\ResetPassword;
use Illuminate\Cache\RateLimiting\Limit;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\ServiceProvider;
use Illuminate\Support\Str;
use Illuminate\Validation\Rules\Password;

class AppServiceProvider extends ServiceProvider
{
    /**
     * Register any application services.
     */
    public function register(): void
    {
        // Konteks tenant per request; di-reset pada setiap siklus request.
        $this->app->scoped(CurrentBusiness::class);
    }

    /**
     * Bootstrap any application services.
     */
    public function boot(): void
    {
        // Kebijakan password: minimal 8 karakter, mengandung huruf dan angka.
        Password::defaults(fn () => Password::min(8)->letters()->numbers());

        // Mitigasi brute force: 5 percobaan per menit per kombinasi email + IP.
        RateLimiter::for('login', function (Request $request) {
            return Limit::perMinute(5)->by(Str::lower((string) $request->input('email')).'|'.$request->ip());
        });

        // Mitigasi pendaftaran massal: 10 per menit per IP.
        RateLimiter::for('register', fn (Request $request) => Limit::perMinute(10)->by($request->ip()));

        // Lupa password dan atur ulang password: 5 per menit per IP.
        RateLimiter::for('password-reset', fn (Request $request) => Limit::perMinute(5)->by($request->ip()));

        // Tautan di email lupa password membuka halaman frontend, bukan route Laravel.
        ResetPassword::createUrlUsing(fn (User $user, string $token) => config('app.frontend_url')
            .'/reset-password?'.http_build_query([
                'token' => $token,
                'email' => $user->getEmailForPasswordReset(),
            ]));

        // Otorisasi berbasis role (config/permissions.php).
        // Ability di luar daftar izin role diteruskan ke policy (return null).
        Gate::before(function (User $user, string $ability) {
            $knownPermissions = collect(config('permissions.roles'))->flatten()->unique();

            if (! $knownPermissions->contains($ability)) {
                return null;
            }

            return app(CurrentBusiness::class)->can($ability);
        });
    }
}
