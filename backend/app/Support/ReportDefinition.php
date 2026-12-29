<?php

namespace App\Support;

use Closure;
use Illuminate\Contracts\Database\Query\Builder;

/**
 * Satu laporan: kolom, query baris (sudah difilter dan diurutkan), pengubah baris,
 * dan ringkasan. Dipakai bersama oleh tampilan JSON dan ekspor CSV agar isinya sama.
 *
 * Tipe kolom: text, date, number, quantity, signed (perubahan bertanda), money.
 */
final class ReportDefinition
{
    /**
     * @param  list<array{key: string, label: string, type: string}>  $columns
     * @param  Closure(mixed): array<string, mixed>  $mapRow
     * @param  Closure(): list<array{label: string, value: mixed, type: string}>  $summary
     */
    public function __construct(
        public readonly string $title,
        public readonly array $columns,
        public readonly Builder $query,
        public readonly Closure $mapRow,
        public readonly Closure $summary,
    ) {}

    public function row(mixed $record): array
    {
        return ($this->mapRow)($record);
    }

    public function summary(): array
    {
        return ($this->summary)();
    }
}
