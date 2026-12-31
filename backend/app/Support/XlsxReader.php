<?php

namespace App\Support;

use RuntimeException;
use SimpleXMLElement;
use ZipArchive;

/**
 * Membaca sheet pertama file Excel (.xlsx) tanpa library tambahan.
 *
 * Teks dikembalikan sebagai string dan angka sebagai float, sehingga angka dari Excel tidak
 * ditafsirkan ulang seperti teks ketikan (mis. 1.255 tetap 1,255, bukan 1.255 ribu).
 */
final class XlsxReader
{
    private const MAIN_NS = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main';

    private const RELATIONSHIP_NS = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';

    private const PACKAGE_RELATIONSHIP_NS = 'http://schemas.openxmlformats.org/package/2006/relationships';

    // Batas ukuran XML setelah diekstrak agar file zip yang sengaja dibuat sangat besar ditolak.
    private const MAX_XML_BYTES = 20 * 1024 * 1024;

    /**
     * @return array<int, array<int, string|float>> nomor baris (mulai 1) => [indeks kolom (mulai 0) => nilai]
     *
     * @throws RuntimeException bukan file xlsx yang bisa dibaca
     */
    public static function rows(string $path): array
    {
        $zip = new ZipArchive;

        if ($zip->open($path, ZipArchive::RDONLY) !== true) {
            throw new RuntimeException('Bukan file xlsx.');
        }

        try {
            $sharedStrings = self::sharedStrings($zip);
            $sheet = self::xml($zip, self::firstSheetPath($zip));
            $rows = [];
            $rowNumber = 0;

            foreach ($sheet->children(self::MAIN_NS)->sheetData->children(self::MAIN_NS)->row as $row) {
                $rowNumber = (int) self::attribute($row, 'r') ?: $rowNumber + 1;
                $columnIndex = -1;

                foreach ($row->children(self::MAIN_NS)->c as $cell) {
                    $reference = self::attribute($cell, 'r');
                    $columnIndex = $reference !== '' ? self::columnIndex($reference) : $columnIndex + 1;
                    $value = self::cellValue($cell, $sharedStrings);

                    if ($value !== null) {
                        $rows[$rowNumber][$columnIndex] = $value;
                    }
                }
            }

            return $rows;
        } finally {
            $zip->close();
        }
    }

    private static function cellValue(SimpleXMLElement $cell, array $sharedStrings): string|float|null
    {
        $children = $cell->children(self::MAIN_NS);
        $raw = isset($children->v) ? (string) $children->v : null;

        return match (self::attribute($cell, 't')) {
            's' => $sharedStrings[(int) $raw] ?? '',
            'inlineStr' => self::text($children->is),
            'str', 'b', 'e', 'd' => $raw,
            default => $raw === null || $raw === '' ? null : (float) $raw,
        };
    }

    /** Teks biasa (<t>) atau teks berformat (beberapa <r><t>). */
    private static function text(?SimpleXMLElement $node): string
    {
        if ($node === null) {
            return '';
        }

        $children = $node->children(self::MAIN_NS);

        if (isset($children->t)) {
            return (string) $children->t;
        }

        $text = '';

        foreach ($children->r as $run) {
            $text .= (string) $run->children(self::MAIN_NS)->t;
        }

        return $text;
    }

    /** @return list<string> */
    private static function sharedStrings(ZipArchive $zip): array
    {
        if ($zip->locateName('xl/sharedStrings.xml') === false) {
            return [];
        }

        $strings = [];

        foreach (self::xml($zip, 'xl/sharedStrings.xml')->children(self::MAIN_NS)->si as $item) {
            $strings[] = self::text($item);
        }

        return $strings;
    }

    /** Lokasi sheet pertama dari workbook.xml dan relasinya; bawaan xl/worksheets/sheet1.xml. */
    private static function firstSheetPath(ZipArchive $zip): string
    {
        $workbook = self::xml($zip, 'xl/workbook.xml');
        $sheet = $workbook->children(self::MAIN_NS)->sheets->children(self::MAIN_NS)->sheet[0] ?? null;
        $relationshipId = $sheet ? (string) $sheet->attributes(self::RELATIONSHIP_NS)['id'] : '';

        if ($relationshipId !== '' && $zip->locateName('xl/_rels/workbook.xml.rels') !== false) {
            $relationships = self::xml($zip, 'xl/_rels/workbook.xml.rels')->children(self::PACKAGE_RELATIONSHIP_NS);

            foreach ($relationships as $relationship) {
                if (self::attribute($relationship, 'Id') === $relationshipId) {
                    $target = self::attribute($relationship, 'Target');

                    return str_starts_with($target, '/') ? ltrim($target, '/') : 'xl/'.$target;
                }
            }
        }

        return 'xl/worksheets/sheet1.xml';
    }

    // Atribut tanpa prefix (mis. r, t) harus dibaca lewat attributes(): setelah children($ns),
    // $element['r'] mencari atribut di namespace tersebut dan hasilnya selalu kosong.
    private static function attribute(SimpleXMLElement $element, string $name): string
    {
        return (string) ($element->attributes()[$name] ?? '');
    }

    private static function xml(ZipArchive $zip, string $name): SimpleXMLElement
    {
        $stat = $zip->statName($name);

        if ($stat === false || $stat['size'] > self::MAX_XML_BYTES) {
            throw new RuntimeException("Bagian {$name} tidak ada atau terlalu besar.");
        }

        // Error XML tidak dijadikan warning PHP; file rusak cukup ditolak lewat exception.
        $previous = libxml_use_internal_errors(true);

        try {
            $xml = simplexml_load_string((string) $zip->getFromName($name), SimpleXMLElement::class, LIBXML_NONET);
        } finally {
            libxml_clear_errors();
            libxml_use_internal_errors($previous);
        }

        if ($xml === false) {
            throw new RuntimeException("Bagian {$name} bukan XML yang valid.");
        }

        return $xml;
    }

    /** "B12" -> 1, "AA3" -> 26 */
    private static function columnIndex(string $reference): int
    {
        $index = 0;

        foreach (str_split(preg_replace('/\d+/', '', strtoupper($reference))) as $letter) {
            $index = $index * 26 + (ord($letter) - 64);
        }

        return $index - 1;
    }
}
