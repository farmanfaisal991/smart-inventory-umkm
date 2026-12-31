<?php

namespace App\Support;

use DateTimeImmutable;
use RuntimeException;
use ZipArchive;

/**
 * File Excel (.xlsx) berisi satu sheet, dibuat tanpa library tambahan (cukup ekstensi zip PHP).
 *
 * Dipakai untuk ekspor laporan dan template impor produk. Angka disimpan sebagai angka
 * sungguhan sehingga tampil benar di Excel dengan pengaturan regional apa pun. CSV bergantung
 * pada pemisah daftar di Windows (koma atau titik koma), sehingga sering terbaca satu kolom.
 *
 * Jenis kolom: text, code (berformat Teks, mis. SKU/barcode agar tidak berubah menjadi
 * 8,99E+12 saat diketik), number, money, date (nilai YYYY-MM-DD).
 */
final class XlsxWriter
{
    private const STYLE_HEADER = 1;

    // Indeks <xf> di styles.xml untuk tiap jenis kolom.
    private const STYLES = ['text' => 0, 'number' => 0, 'money' => 2, 'date' => 3, 'code' => 4];

    private const MIN_WIDTH = 8;

    // Kolom kode cukup lebar untuk nomor barcode 13 digit.
    private const MIN_CODE_WIDTH = 16;

    private const MAX_WIDTH = 60;

    /**
     * @param  list<array{label: string, type?: string}>  $columns
     * @param  iterable<list<mixed>>  $rows  nilai tiap baris, urut sesuai $columns
     * @param  bool  $autoFilter  tombol filter di baris judul
     */
    public static function build(string $sheetName, array $columns, iterable $rows, bool $autoFilter = true): string
    {
        $types = array_map(fn (array $column) => $column['type'] ?? 'text', $columns);
        $widths = array_map(fn (array $column) => mb_strlen($column['label']) + 2, $columns);

        $headerCells = '';
        foreach ($columns as $index => $column) {
            $headerCells .= self::textCell(self::reference($index, 1), $column['label'], self::STYLE_HEADER);
        }

        $xmlRows = ["<row r=\"1\">{$headerCells}</row>"];
        $rowNumber = 1;

        foreach ($rows as $values) {
            $rowNumber++;
            $cells = '';

            foreach ($types as $index => $type) {
                $value = $values[$index] ?? null;
                $cells .= self::cell(self::reference($index, $rowNumber), $value, $type);
                $widths[$index] = max($widths[$index], self::displayLength($value, $type));
            }

            $xmlRows[] = "<row r=\"{$rowNumber}\">{$cells}</row>";
        }

        $sheetName = self::sheetName($sheetName);
        $range = '$A$1:$'.self::columnName(count($columns) - 1).'$'.$rowNumber;

        return self::zip([
            '[Content_Types].xml' => self::contentTypes(),
            '_rels/.rels' => self::rootRelationships(),
            'xl/workbook.xml' => self::workbook($sheetName, $autoFilter ? $range : null),
            'xl/_rels/workbook.xml.rels' => self::workbookRelationships(),
            'xl/styles.xml' => self::styles(),
            'xl/worksheets/sheet1.xml' => self::worksheet($xmlRows, $types, $widths, $autoFilter ? str_replace('$', '', $range) : null),
        ]);
    }

    private static function cell(string $reference, mixed $value, string $type): string
    {
        if ($value === null || $value === '') {
            return '';
        }

        $style = self::STYLES[$type] ?? 0;

        if (in_array($type, ['number', 'money'], true) && is_numeric($value)) {
            return self::numberCell($reference, self::numberText($value), $style);
        }

        if ($type === 'date' && is_string($value)) {
            $date = DateTimeImmutable::createFromFormat('!Y-m-d', $value);

            if ($date !== false) {
                // Excel menyimpan tanggal sebagai jumlah hari sejak 30 Desember 1899.
                $days = (int) (new DateTimeImmutable('1899-12-30'))->diff($date)->format('%a');

                return self::numberCell($reference, (string) $days, $style);
            }
        }

        return self::textCell($reference, (string) $value, $style);
    }

    private static function numberCell(string $reference, string $number, int $style): string
    {
        $styleAttribute = $style > 0 ? " s=\"{$style}\"" : '';

        return "<c r=\"{$reference}\"{$styleAttribute}><v>{$number}</v></c>";
    }

    // inlineStr tidak pernah dijalankan sebagai rumus, jadi teks "=..." tetap tampil apa adanya.
    private static function textCell(string $reference, string $text, int $style): string
    {
        $styleAttribute = $style > 0 ? " s=\"{$style}\"" : '';
        // Karakter kontrol tidak boleh ada di XML dan membuat file dianggap rusak oleh Excel.
        $clean = preg_replace('/[\x00-\x08\x0B\x0C\x0E-\x1F]/', '', $text);

        return "<c r=\"{$reference}\"{$styleAttribute} t=\"inlineStr\"><is><t xml:space=\"preserve\">"
            .self::escape($clean).'</t></is></c>';
    }

    private static function numberText(int|float|string $value): string
    {
        return is_string($value) ? $value : rtrim(rtrim(sprintf('%.10F', $value), '0'), '.');
    }

    private static function displayLength(mixed $value, string $type): int
    {
        if ($value === null || $value === '') {
            return 0;
        }

        if ($type === 'date') {
            return 12;
        }

        $length = mb_strlen((string) $value);

        // Ruang untuk pemisah ribuan yang ditampilkan Excel.
        return in_array($type, ['number', 'money'], true) ? $length + intdiv($length, 3) + 2 : $length + 2;
    }

    /** @param  list<string>  $xmlRows */
    private static function worksheet(array $xmlRows, array $types, array $widths, ?string $filterRange): string
    {
        $cols = '';

        foreach ($types as $index => $type) {
            $number = $index + 1;
            $minimum = $type === 'code' ? self::MIN_CODE_WIDTH : self::MIN_WIDTH;
            $width = min(max($widths[$index], $minimum), self::MAX_WIDTH);
            // Gaya kolom berlaku juga untuk sel kosong yang nanti diisi pengguna.
            $style = $type === 'code' ? ' style="'.self::STYLES['code'].'"' : '';
            $cols .= "<col min=\"{$number}\" max=\"{$number}\" width=\"{$width}\"{$style} customWidth=\"1\"/>";
        }

        return self::xmlHeader()
            .'<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">'
            .'<sheetViews><sheetView workbookViewId="0">'
            .'<pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/>'
            .'</sheetView></sheetViews>'
            ."<cols>{$cols}</cols>"
            .'<sheetData>'.implode('', $xmlRows).'</sheetData>'
            .($filterRange ? "<autoFilter ref=\"{$filterRange}\"/>" : '')
            .'</worksheet>';
    }

    private static function workbook(string $sheetName, ?string $filterRange): string
    {
        $name = self::escape($sheetName);
        $definedNames = $filterRange === null ? '' : '<definedNames>'
            .'<definedName name="_xlnm._FilterDatabase" localSheetId="0" hidden="1">'
            .self::escape("'".str_replace("'", "''", $sheetName)."'!".$filterRange)
            .'</definedName></definedNames>';

        return self::xmlHeader()
            .'<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" '
            .'xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">'
            ."<sheets><sheet name=\"{$name}\" sheetId=\"1\" r:id=\"rId1\"/></sheets>"
            .$definedNames
            .'</workbook>';
    }

    // 0 biasa, 1 judul tebal, 2 uang #,##0, 3 tanggal pendek sesuai bahasa Excel, 4 Teks (@).
    private static function styles(): string
    {
        return self::xmlHeader()
            .'<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">'
            .'<fonts count="2"><font><sz val="11"/><name val="Calibri"/></font>'
            .'<font><b/><sz val="11"/><name val="Calibri"/></font></fonts>'
            .'<fills count="2"><fill><patternFill patternType="none"/></fill>'
            .'<fill><patternFill patternType="gray125"/></fill></fills>'
            .'<borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders>'
            .'<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>'
            .'<cellXfs count="5">'
            .'<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>'
            .'<xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/>'
            .'<xf numFmtId="3" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/>'
            .'<xf numFmtId="14" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/>'
            .'<xf numFmtId="49" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/>'
            .'</cellXfs>'
            .'<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles>'
            .'</styleSheet>';
    }

    private static function contentTypes(): string
    {
        return self::xmlHeader()
            .'<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">'
            .'<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>'
            .'<Default Extension="xml" ContentType="application/xml"/>'
            .'<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>'
            .'<Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>'
            .'<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>'
            .'</Types>';
    }

    private static function rootRelationships(): string
    {
        return self::xmlHeader()
            .'<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'
            .'<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>'
            .'</Relationships>';
    }

    private static function workbookRelationships(): string
    {
        return self::xmlHeader()
            .'<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'
            .'<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/>'
            .'<Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>'
            .'</Relationships>';
    }

    /** @param  array<string, string>  $files  nama file di dalam zip => isi */
    private static function zip(array $files): string
    {
        $path = tempnam(sys_get_temp_dir(), 'xlsx');
        $zip = new ZipArchive;

        if ($path === false || $zip->open($path, ZipArchive::CREATE | ZipArchive::OVERWRITE) !== true) {
            throw new RuntimeException('File Excel tidak dapat dibuat.');
        }

        // [Content_Types].xml ditulis pertama agar file dikenali sebagai dokumen Office.
        foreach ($files as $name => $content) {
            $zip->addFromString($name, $content);
        }

        $zip->close();
        $binary = (string) file_get_contents($path);
        unlink($path);

        return $binary;
    }

    /** Nama sheet maksimal 31 karakter tanpa karakter [ ] : * ? / \ */
    private static function sheetName(string $name): string
    {
        $clean = trim(mb_substr(preg_replace('/[\[\]:*?\/\\\\]/', '', $name), 0, 31));

        return $clean !== '' ? $clean : 'Sheet1';
    }

    /** 0 -> A, 25 -> Z, 26 -> AA */
    private static function columnName(int $index): string
    {
        $name = '';

        for ($number = $index + 1; $number > 0; $number = intdiv($number - 1, 26)) {
            $name = chr(65 + ($number - 1) % 26).$name;
        }

        return $name;
    }

    private static function reference(int $columnIndex, int $rowNumber): string
    {
        return self::columnName($columnIndex).$rowNumber;
    }

    private static function escape(string $text): string
    {
        return htmlspecialchars($text, ENT_XML1 | ENT_QUOTES, 'UTF-8');
    }

    private static function xmlHeader(): string
    {
        return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
    }
}
