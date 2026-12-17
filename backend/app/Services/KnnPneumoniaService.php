<?php

namespace App\Services;

use App\Models\KnnConfig;
use App\Models\ReferenceCase;
use RuntimeException;

class KnnPneumoniaService
{
    public const FIXED_K = 5;

    public const FEATURE_LABELS_ID = [
        'Gender' => 'Jenis Kelamin',
        'Age' => 'Usia',
        'Cough' => 'Batuk',
        'Fever' => 'Demam',
        'Shortness_of_breath' => 'Sesak Napas',
        'Chest_pain' => 'Nyeri Dada',
        'Fatigue' => 'Kelelahan',
        'Confusion' => 'Penurunan Kesadaran / Linglung',
        'Oxygen_saturation' => 'Saturasi Oksigen (SpO2)',
        'Crackles' => 'Suara Napas Tambahan (Crackles)',
        'Sputum_color' => 'Warna Dahak',
        'Temperature' => 'Suhu Tubuh',
    ];

    public const VALUE_LABELS_ID = [
        'Gender' => ['M' => 'Laki-laki', 'F' => 'Perempuan'],
        'Cough' => ['None' => 'Tidak Ada', 'Dry' => 'Kering', 'Wet' => 'Berdahak', 'Bloody' => 'Berdarah'],
        'Fever' => ['None' => 'Tidak Ada', 'Low' => 'Ringan', 'Moderate' => 'Sedang', 'High' => 'Tinggi'],
        'Shortness_of_breath' => ['None' => 'Tidak Ada', 'Mild' => 'Ringan', 'Moderate' => 'Sedang', 'Severe' => 'Berat'],
        'Chest_pain' => ['None' => 'Tidak Ada', 'Mild' => 'Ringan', 'Moderate' => 'Sedang', 'Severe' => 'Berat'],
        'Fatigue' => ['None' => 'Tidak Ada', 'Mild' => 'Ringan', 'Moderate' => 'Sedang', 'Severe' => 'Berat'],
        'Confusion' => ['No' => 'Tidak', 'Yes' => 'Ya'],
        'Crackles' => ['No' => 'Tidak', 'Yes' => 'Ya'],
        'Sputum_color' => [
            'None' => 'Tidak Ada',
            'Clear' => 'Bening',
            'Yellow' => 'Kuning',
            'Green' => 'Hijau',
            'Bloody' => 'Berdarah',
        ],
    ];

    /**
     * Mem-parse angka input (menerima koma maupun titik).
     * Jika Temperature > 100, dibagi 10 (misal 392 -> 39.2).
     * Mengembalikan null bila kosong atau tidak valid.
     */
    public function parseOptionalNumeric(mixed $rawValue, bool $isTemperature = false): ?float
    {
        if ($rawValue === null || is_bool($rawValue) || is_array($rawValue) || is_object($rawValue)) {
            return null;
        }

        if (is_int($rawValue) || is_float($rawValue)) {
            $num = (float) $rawValue;
            if (! is_finite($num)) {
                return null;
            }

            return ($isTemperature && $num > 100.0) ? $num / 10.0 : $num;
        }

        $trimmed = trim((string) $rawValue);
        if ($trimmed === '' || $trimmed === '-') {
            return null;
        }

        $normalized = str_replace(',', '.', $trimmed);
        if (! is_numeric($normalized)) {
            return null;
        }

        $parsed = (float) $normalized;
        if (! is_finite($parsed)) {
            return null;
        }

        return ($isTemperature && $parsed > 100.0) ? $parsed / 10.0 : $parsed;
    }

    /**
     * Normalisasi bobot fitur agar total tepat 1.0.
     *
     * @param  array<int, mixed>  $weights
     * @return array<int, float>
     */
    public function normalizeWeights(array $weights, int $featureCount): array
    {
        if ($featureCount <= 0) {
            return [];
        }

        if (count($weights) !== $featureCount) {
            return array_fill(0, $featureCount, 1.0 / $featureCount);
        }

        $arr = array_map(static function (mixed $w): float {
            if (is_numeric($w)) {
                $val = (float) $w;

                return (is_finite($val) && $val >= 0.0) ? $val : 0.0;
            }

            return 0.0;
        }, array_values($weights));

        $sum = array_sum($arr);
        if ($sum <= 0.0) {
            return array_fill(0, $featureCount, 1.0 / $featureCount);
        }

        return array_map(static fn (float $v): float => $v / $sum, $arr);
    }

    /**
     * Preprocessing input mentah menjadi vektor fitur ternormalisasi [0.0, 1.0].
     *
     * @param  array<string, mixed>  $rawInput
     * @return array{
     *     vector: array<int, float>,
     *     parsedNumeric: array<string, array{value: float, wasImputed: bool}>,
     *     imputedFields: array<int, array{field: string, label: string, median: float}>
     * }
     */
    public function preprocessInput(array $rawInput, KnnConfig $config): array
    {
        $featureCols = $config->feature_cols ?? [];
        $numericCols = $config->numeric_cols ?? [];
        $encodingMaps = $config->encoding_maps ?? [];
        $numericMedians = $config->numeric_medians ?? [];
        $scalerMin = $config->scaler_min ?? [];
        $scalerMax = $config->scaler_max ?? [];

        $numericSet = array_flip($numericCols);
        $vector = [];
        $parsedNumeric = [];
        $imputedFields = [];

        foreach ($featureCols as $col) {
            $rawVal = $this->getInputValue($rawInput, $col);

            if (isset($numericSet[$col])) {
                $isTemp = $col === 'Temperature';
                $parsed = $this->parseOptionalNumeric($rawVal, $isTemp);

                if ($parsed === null) {
                    $finalNumeric = (float) ($numericMedians[$col] ?? 0.0);
                    $imputedFields[] = [
                        'field' => $col,
                        'label' => self::FEATURE_LABELS_ID[$col] ?? $col,
                        'median' => $finalNumeric,
                    ];
                } else {
                    $finalNumeric = $parsed;
                }

                $parsedNumeric[$col] = [
                    'value' => $finalNumeric,
                    'wasImputed' => $parsed === null,
                ];

                $minVal = (float) ($scalerMin[$col] ?? 0.0);
                $maxVal = (float) ($scalerMax[$col] ?? 0.0);
                $span = $maxVal - $minVal;
                $scaled = $span > 0.0 ? ($finalNumeric - $minVal) / $span : 0.0;
                $vector[] = $this->clamp($scaled, 0.0, 1.0);
            } else {
                $colMap = $encodingMaps[$col] ?? [];
                $lowerMap = [];
                foreach ($colMap as $k => $v) {
                    $lowerMap[strtolower((string) $k)] = (float) $v;
                }

                $key = is_string($rawVal) ? strtolower(trim($rawVal)) : '';
                $encoded = array_key_exists($key, $lowerMap) ? $lowerMap[$key] : 0.0;
                $vector[] = $encoded;
            }
        }

        return [
            'vector' => $vector,
            'parsedNumeric' => $parsedNumeric,
            'imputedFields' => $imputedFields,
        ];
    }

    /**
     * Menjalankan siklus Retrieve + Reuse KNN (K = 5) beserta Explainability lengkap.
     *
     * @param  array<string, mixed>  $rawInput
     * @return array<string, mixed>
     */
    public function diagnose(array $rawInput): array
    {
        $config = KnnConfig::query()->first();
        if (! $config) {
            throw new RuntimeException('Konfigurasi KNN (knn_configs) tidak ditemukan di database.');
        }

        $referenceCases = ReferenceCase::query()
            ->orderBy('id')
            ->get(['id', 'case_code', 'feature_vector', 'diagnosis']);

        $totalCases = $referenceCases->count();
        if ($totalCases === 0) {
            throw new RuntimeException('Basis kasus (reference_cases) kosong di database.');
        }

        $featureCols = $config->feature_cols ?? [];
        $featureWeights = $config->feature_weights ?? [];
        $kValue = (int) ($config->k_value ?: self::FIXED_K);
        $k = min($kValue, $totalCases);

        $weights = $this->normalizeWeights($featureWeights, count($featureCols));
        $preprocessed = $this->preprocessInput($rawInput, $config);
        $queryVec = $preprocessed['vector'];
        $parsedNumeric = $preprocessed['parsedNumeric'];
        $imputedFields = $preprocessed['imputedFields'];

        $vecLen = count($queryVec);
        $caseVectors = [];
        $scoredCases = [];

        // 1. RETRIEVE: Weighted Normalized Euclidean Distance & Similarity untuk seluruh basis kasus
        foreach ($referenceCases as $idx => $case) {
            $caseVec = $case->feature_vector ?? [];
            $caseVectors[$idx] = $caseVec;

            $weightedSumSq = 0.0;
            for ($i = 0; $i < $vecLen; $i++) {
                $diff = $queryVec[$i] - (float) ($caseVec[$i] ?? 0.0);
                $weightedSumSq += $weights[$i] * $diff * $diff;
            }

            $distance = sqrt($this->clamp($weightedSumSq, 0.0, 1.0));
            $similarity = (1.0 - $distance) * 100.0;

            $scoredCases[] = [
                'caseIndex' => $idx,
                'caseCode' => $case->case_code,
                'distance' => $distance,
                'similarity' => $similarity,
                'label' => (int) $case->diagnosis,
            ];
        }

        // Urutkan berdasarkan jarak terkecil (tie-break stabil berdasarkan indeks asli)
        usort($scoredCases, static function (array $a, array $b): int {
            if ($a['distance'] !== $b['distance']) {
                return $a['distance'] <=> $b['distance'];
            }

            return $a['caseIndex'] <=> $b['caseIndex'];
        });

        $topSlice = array_slice($scoredCases, 0, $k);
        $topK = [];
        foreach ($topSlice as $rank => $item) {
            $decoded = $this->decodeCaseSummary($caseVectors[$item['caseIndex']], $config);
            $topK[] = [
                'rank' => $rank + 1,
                'caseIndex' => $item['caseIndex'],
                'caseCode' => $item['caseCode'],
                'distance' => $this->roundTo($item['distance'], 6),
                'similarity' => $this->roundTo($item['similarity'], 2),
                'rawSimilarity' => $item['similarity'],
                'label' => $item['label'],
                'labelText' => $item['label'] === 1 ? 'Positif Pneumonia' : 'Negatif (Tidak Pneumonia)',
                'summary' => $decoded,
            ];
        }

        // 2. REUSE: Similarity-Weighted Voting dari K = 5 tetangga terdekat
        $weightYes = 0.0;
        $weightNo = 0.0;
        $positiveCount = 0;
        $negativeCount = 0;

        foreach ($topK as $nb) {
            if ($nb['label'] === 1) {
                $weightYes += $nb['rawSimilarity'];
                $positiveCount++;
            } else {
                $weightNo += $nb['rawSimilarity'];
                $negativeCount++;
            }
        }

        $totalWeight = $weightYes + $weightNo;
        if ($totalWeight > 0.0) {
            $prediction = $weightYes >= $weightNo ? 1 : 0;
            $winnerWeight = $prediction === 1 ? $weightYes : $weightNo;
            $confidencePct = ($winnerWeight / $totalWeight) * 100.0;
        } else {
            $prediction = $positiveCount >= $negativeCount ? 1 : 0;
            $confidencePct = (max($positiveCount, $negativeCount) / $k) * 100.0;
        }

        $isPositive = $prediction === 1;
        $statusLabel = $isPositive ? 'POSITIF PNEUMONIA' : 'NEGATIF (TIDAK PNEUMONIA)';
        $topSimilarityPct = count($topK) > 0 ? $topK[0]['similarity'] : 0.0;

        // 3. EXPLAINABILITY
        // 3a. Ringkasan voting 5 kasus terdekat
        $roundedWeightYes = $this->roundTo($weightYes, 2);
        $roundedWeightNo = $this->roundTo($weightNo, 2);
        $fmtWeightYes = str_replace('.', ',', number_format($roundedWeightYes, 2, '.', ''));
        $fmtWeightNo = str_replace('.', ',', number_format($roundedWeightNo, 2, '.', ''));
        $fmtTopSim = str_replace('.', ',', number_format($topSimilarityPct, 2, '.', ''));

        $alasanCbr = $isPositive
            ? "Dari {$k} data pasien paling mirip pada metode KNN, {$positiveCount} pasien terdiagnosis Positif Pneumonia (bobot kemiripan {$fmtWeightYes}%) dan {$negativeCount} pasien Negatif (bobot kemiripan {$fmtWeightNo}%), dengan tingkat kemiripan tertinggi {$fmtTopSim}%."
            : "Dari {$k} data pasien paling mirip pada metode KNN, {$negativeCount} pasien terdiagnosis Negatif/Normal (bobot kemiripan {$fmtWeightNo}%) dan {$positiveCount} pasien Positif Pneumonia (bobot kemiripan {$fmtWeightYes}%), dengan tingkat kemiripan tertinggi {$fmtTopSim}%.";

        // 3b. 3 Fitur paling berpengaruh terhadap kecocokan kasus teratas: w_i * (1 - |x_i - top1_i|)
        $top1Vec = $caseVectors[$topK[0]['caseIndex']];
        $top1Decoded = $topK[0]['summary'];
        $featureContributions = [];

        foreach ($featureCols as $idx => $col) {
            $closeness = 1.0 - abs($queryVec[$idx] - (float) ($top1Vec[$idx] ?? 0.0));
            $contribution = $weights[$idx] * $closeness;
            $featureContributions[] = [
                'index' => $idx,
                'key' => $col,
                'label' => self::FEATURE_LABELS_ID[$col] ?? $col,
                'weightPct' => $this->roundTo($weights[$idx] * 100.0, 1),
                'matchPct' => $this->roundTo($closeness * 100.0, 1),
                'contributionScore' => $this->roundTo($contribution * 100.0, 2),
                'rawContribution' => $contribution,
                'topCaseValue' => $top1Decoded[$col] ?? '-',
            ];
        }

        usort($featureContributions, static function (array $a, array $b): int {
            if ($a['rawContribution'] !== $b['rawContribution']) {
                return $b['rawContribution'] <=> $a['rawContribution'];
            }

            return $a['index'] <=> $b['index'];
        });

        $top3Features = array_map(static function (array $item): array {
            unset($item['index']);

            return $item;
        }, array_slice($featureContributions, 0, 3));

        // 3c. Daftar faktor gejala klinis pasien
        $factors = $this->analyzeClinicalFactors($rawInput, $parsedNumeric);

        return [
            'k' => $k,
            'totalCases' => $totalCases,
            'prediction' => $prediction,
            'isPositive' => $isPositive,
            'statusLabel' => $statusLabel,
            'confidencePct' => $this->roundTo($confidencePct, 2),
            'topSimilarityPct' => $this->roundTo($topSimilarityPct, 2),
            'voting' => [
                'positiveCount' => $positiveCount,
                'negativeCount' => $negativeCount,
                'weightYes' => $roundedWeightYes,
                'weightNo' => $roundedWeightNo,
            ],
            'alasanCbr' => $alasanCbr,
            'top3Features' => $top3Features,
            'faktorPneumonia' => $factors['faktorPneumonia'],
            'faktorNormal' => $factors['faktorNormal'],
            'neighbors' => $topK,
            'imputedFields' => $imputedFields,
            'parsedNumeric' => $parsedNumeric,
        ];
    }

    /**
     * Mendekode fitur dari vektor ternormalisasi basis kasus ke bentuk terbaca manusia.
     *
     * @param  array<int, float|int>  $caseVec
     * @return array<string, string>
     */
    private function decodeCaseSummary(array $caseVec, KnnConfig $config): array
    {
        $featureCols = $config->feature_cols ?? [];
        $numericSet = array_flip($config->numeric_cols ?? []);
        $encodingMaps = $config->encoding_maps ?? [];
        $scalerMin = $config->scaler_min ?? [];
        $scalerMax = $config->scaler_max ?? [];

        $decoded = [];

        foreach ($featureCols as $idx => $col) {
            $val = (float) ($caseVec[$idx] ?? 0.0);

            if (isset($numericSet[$col])) {
                $minVal = (float) ($scalerMin[$col] ?? 0.0);
                $maxVal = (float) ($scalerMax[$col] ?? 0.0);
                $raw = $minVal + $val * ($maxVal - $minVal);

                if ($col === 'Age') {
                    $decoded[$col] = ((int) round($raw)).' th';
                } elseif ($col === 'Temperature') {
                    $decoded[$col] = number_format($raw, 1, '.', '').' °C';
                } elseif ($col === 'Oxygen_saturation') {
                    $decoded[$col] = ((int) round($raw)).'%';
                } else {
                    $decoded[$col] = number_format($raw, 1, '.', '');
                }
            } else {
                $colMap = $encodingMaps[$col] ?? [];
                $closestKey = '';
                $closestDiff = INF;

                foreach ($colMap as $k => $v) {
                    $diff = abs((float) $v - $val);
                    if ($diff < $closestDiff) {
                        $closestDiff = $diff;
                        $closestKey = (string) $k;
                    }
                }

                $decoded[$col] = self::VALUE_LABELS_ID[$col][$closestKey] ?? ($closestKey !== '' ? $closestKey : '-');
            }
        }

        return $decoded;
    }

    /**
     * Menyusun analisis gejala klinis pasien yang mengarah ke pneumonia vs faktor normal/aman.
     *
     * @param  array<string, mixed>  $rawInput
     * @param  array<string, array{value: float, wasImputed: bool}>  $parsedNumeric
     * @return array{faktorPneumonia: array<int, string>, faktorNormal: array<int, string>}
     */
    private function analyzeClinicalFactors(array $rawInput, array $parsedNumeric): array
    {
        $getStr = function (string $key) use ($rawInput): string {
            $v = $this->getInputValue($rawInput, $key);

            return is_string($v) ? strtolower(trim($v)) : '';
        };

        $faktorPneumonia = [];
        $faktorNormal = [];

        // Batuk
        $cough = $getStr('Cough');
        if ($cough === 'bloody') {
            $faktorPneumonia[] = 'Mengalami batuk berdarah';
        } elseif ($cough === 'wet') {
            $faktorPneumonia[] = 'Mengalami batuk berdahak';
        } elseif ($cough === 'dry') {
            $faktorPneumonia[] = 'Mengalami batuk kering';
        } else {
            $faktorNormal[] = 'Tidak mengalami batuk';
        }

        // Demam
        $fever = $getStr('Fever');
        if ($fever === 'high') {
            $faktorPneumonia[] = 'Demam tinggi';
        } elseif ($fever === 'moderate') {
            $faktorPneumonia[] = 'Demam sedang';
        } elseif ($fever === 'low') {
            $faktorNormal[] = 'Demam ringan';
        } else {
            $faktorNormal[] = 'Tidak mengalami demam';
        }

        // Suhu tubuh
        if (isset($parsedNumeric['Temperature'])) {
            $tempInfo = $parsedNumeric['Temperature'];
            $tempStr = str_replace('.', ',', number_format($tempInfo['value'], 1, '.', ''));
            $suffix = $tempInfo['wasImputed'] ? ' (nilai rata-rata otomatis)' : '';
            if ($tempInfo['value'] >= 38.0) {
                $faktorPneumonia[] = "Suhu tubuh tinggi ({$tempStr} °C){$suffix}";
            } else {
                $faktorNormal[] = "Suhu tubuh masih normal ({$tempStr} °C){$suffix}";
            }
        }

        // Saturasi Oksigen
        if (isset($parsedNumeric['Oxygen_saturation'])) {
            $spo2Info = $parsedNumeric['Oxygen_saturation'];
            $spo2Str = str_replace('.', ',', number_format($spo2Info['value'], 1, '.', ''));
            $suffix = $spo2Info['wasImputed'] ? ' (nilai rata-rata otomatis)' : '';
            if ($spo2Info['value'] < 95.0) {
                $faktorPneumonia[] = "Kadar oksigen darah rendah ({$spo2Str}%, di bawah 95%){$suffix}";
            } else {
                $faktorNormal[] = "Kadar oksigen darah normal ({$spo2Str}%){$suffix}";
            }
        }

        // Sesak Napas
        $sob = $getStr('Shortness_of_breath');
        if ($sob === 'severe') {
            $faktorPneumonia[] = 'Sesak napas berat';
        } elseif ($sob === 'moderate') {
            $faktorPneumonia[] = 'Sesak napas sedang';
        } elseif ($sob === 'mild') {
            $faktorPneumonia[] = 'Sesak napas ringan';
        } else {
            $faktorNormal[] = 'Tidak mengalami sesak napas';
        }

        // Suara Napas Tambahan (Crackles)
        if ($getStr('Crackles') === 'yes') {
            $faktorPneumonia[] = 'Terdengar suara napas tambahan (crackles)';
        } else {
            $faktorNormal[] = 'Tidak terdengar suara napas tambahan (crackles)';
        }

        // Warna Dahak
        $sputum = $getStr('Sputum_color');
        if ($sputum === 'bloody') {
            $faktorPneumonia[] = 'Dahak bercampur darah';
        } elseif ($sputum === 'yellow') {
            $faktorPneumonia[] = 'Warna dahak kuning (mengindikasikan infeksi)';
        } elseif ($sputum === 'green') {
            $faktorPneumonia[] = 'Warna dahak hijau (mengindikasikan infeksi)';
        } elseif ($sputum === 'clear') {
            $faktorNormal[] = 'Dahak berwarna bening (normal)';
        } else {
            $faktorNormal[] = 'Tidak mengeluarkan dahak';
        }

        // Nyeri Dada
        $chest = $getStr('Chest_pain');
        if ($chest === 'severe') {
            $faktorPneumonia[] = 'Nyeri dada berat';
        } elseif ($chest === 'moderate') {
            $faktorPneumonia[] = 'Nyeri dada sedang';
        } elseif ($chest === 'mild') {
            $faktorPneumonia[] = 'Nyeri dada ringan';
        } else {
            $faktorNormal[] = 'Tidak mengalami nyeri dada';
        }

        // Kelelahan
        $fatigue = $getStr('Fatigue');
        if ($fatigue === 'severe') {
            $faktorPneumonia[] = 'Tubuh terasa sangat lelah';
        } elseif ($fatigue === 'moderate') {
            $faktorPneumonia[] = 'Mengalami kelelahan sedang';
        } else {
            $faktorNormal[] = $fatigue === 'mild' ? 'Mengalami kelelahan ringan' : 'Tidak mengalami kelelahan';
        }

        // Penurunan Kesadaran / Linglung
        if ($getStr('Confusion') === 'yes') {
            $faktorPneumonia[] = 'Mengalami penurunan kesadaran atau linglung';
        } else {
            $faktorNormal[] = 'Kesadaran normal (tidak linglung)';
        }

        return [
            'faktorPneumonia' => $faktorPneumonia,
            'faktorNormal' => $faktorNormal,
        ];
    }

    /**
     * Mengambil nilai input baik dengan key asli (PascalCase) maupun snake_case.
     *
     * @param  array<string, mixed>  $rawInput
     */
    private function getInputValue(array $rawInput, string $col): mixed
    {
        if (array_key_exists($col, $rawInput)) {
            return $rawInput[$col];
        }

        $lowerKey = strtolower($col);
        if (array_key_exists($lowerKey, $rawInput)) {
            return $rawInput[$lowerKey];
        }

        return null;
    }

    private function clamp(float $val, float $min, float $max): float
    {
        return min($max, max($min, $val));
    }

    private function roundTo(float $val, int $decimals = 2): float
    {
        return round($val, $decimals, PHP_ROUND_HALF_UP);
    }
}
