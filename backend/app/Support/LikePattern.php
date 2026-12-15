<?php

namespace App\Support;

/**
 * Pola pencarian LIKE "mengandung kata".
 *
 * Karakter %, _, dan \ dari input pengguna di-escape agar dicari apa adanya,
 * bukan sebagai wildcard LIKE (mis. "50%" tidak mencocokkan semua data).
 */
class LikePattern
{
    public static function contains(string $term): string
    {
        return '%'.str_replace(['\\', '%', '_'], ['\\\\', '\\%', '\\_'], $term).'%';
    }
}
