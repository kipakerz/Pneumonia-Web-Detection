<?php

namespace App\Http\Controllers;

use App\Models\Examination;
use App\Models\KnnConfig;
use App\Models\ReferenceCase;
use App\Services\KnnPneumoniaService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Validator;

class ExaminationController extends Controller
{
    private const CATEGORICAL_OPTIONS = [
        'gender' => ['m' => 'M', 'f' => 'F'],
        'cough' => ['none' => 'None', 'dry' => 'Dry', 'wet' => 'Wet', 'bloody' => 'Bloody'],
        'fever' => ['none' => 'None', 'low' => 'Low', 'moderate' => 'Moderate', 'high' => 'High'],
        'shortness_of_breath' => ['none' => 'None', 'mild' => 'Mild', 'moderate' => 'Moderate', 'severe' => 'Severe'],
        'chest_pain' => ['none' => 'None', 'mild' => 'Mild', 'moderate' => 'Moderate', 'severe' => 'Severe'],
        'fatigue' => ['none' => 'None', 'mild' => 'Mild', 'moderate' => 'Moderate', 'severe' => 'Severe'],
        'confusion' => ['no' => 'No', 'yes' => 'Yes'],
        'crackles' => ['no' => 'No', 'yes' => 'Yes'],
        'sputum_color' => ['none' => 'None', 'clear' => 'Clear', 'yellow' => 'Yellow', 'green' => 'Green', 'bloody' => 'Bloody'],
    ];

    private const KEY_ALIASES = [
        'Gender' => 'gender',
        'Age' => 'age',
        'Temperature' => 'temperature',
        'Oxygen_saturation' => 'oxygen_saturation',
        'Cough' => 'cough',
        'Fever' => 'fever',
        'Shortness_of_breath' => 'shortness_of_breath',
        'Chest_pain' => 'chest_pain',
        'Fatigue' => 'fatigue',
        'Confusion' => 'confusion',
        'Crackles' => 'crackles',
        'Sputum_color' => 'sputum_color',
    ];

    public function __construct(
        private readonly KnnPneumoniaService $knnService
    ) {}

    /**
     * GET /api/stats
     */
    public function stats(): JsonResponse
    {
        $config = KnnConfig::query()->first();

        return response()->json([
            'reference_cases' => ReferenceCase::query()->count(),
            'k_value' => (int) ($config?->k_value ?? KnnPneumoniaService::FIXED_K),
            'examinations' => Examination::query()->count(),
        ]);
    }

    /**
     * GET /api/examinations
     */
    public function index(): JsonResponse
    {
        $examinations = Examination::query()->latest()->get();

        return response()->json([
            'data' => $examinations,
        ]);
    }

    /**
     * GET /api/examinations/{id}
     */
    public function show(int $id): JsonResponse
    {
        $examination = Examination::query()->findOrFail($id);

        return response()->json([
            'data' => $examination,
        ]);
    }

    /**
     * POST /api/examinations
     */
    public function store(Request $request): JsonResponse
    {
        $payload = $this->normalizePayloadKeys($request->all());

        if (isset($payload['nama_pasien']) && is_string($payload['nama_pasien'])) {
            $payload['nama_pasien'] = trim($payload['nama_pasien']);
        }

        $validator = Validator::make($payload, [
            'nama_pasien' => ['required', 'string', 'max:120'],
            'gender' => ['required', 'string', $this->categoricalRule('gender')],
            'age' => ['nullable', $this->numericRangeRule('Usia', 0.0, 120.0, false)],
            'temperature' => ['nullable', $this->numericRangeRule('Suhu tubuh', 30.0, 45.0, true)],
            'oxygen_saturation' => ['nullable', $this->numericRangeRule('Saturasi oksigen (SpO2)', 50.0, 100.0, false)],
            'cough' => ['required', 'string', $this->categoricalRule('cough')],
            'fever' => ['required', 'string', $this->categoricalRule('fever')],
            'shortness_of_breath' => ['required', 'string', $this->categoricalRule('shortness_of_breath')],
            'chest_pain' => ['required', 'string', $this->categoricalRule('chest_pain')],
            'fatigue' => ['required', 'string', $this->categoricalRule('fatigue')],
            'confusion' => ['required', 'string', $this->categoricalRule('confusion')],
            'crackles' => ['required', 'string', $this->categoricalRule('crackles')],
            'sputum_color' => ['required', 'string', $this->categoricalRule('sputum_color')],
        ]);

        $validated = $validator->validate();

        // Konversi nilai kategorikal ke format kanonik
        foreach (self::CATEGORICAL_OPTIONS as $field => $map) {
            $validated[$field] = $map[strtolower(trim((string) $validated[$field]))];
        }

        // Jalankan perhitungan KNN (K = 5)
        $diagnosis = $this->knnService->diagnose([
            'Gender' => $validated['gender'],
            'Age' => $validated['age'] ?? null,
            'Temperature' => $validated['temperature'] ?? null,
            'Oxygen_saturation' => $validated['oxygen_saturation'] ?? null,
            'Cough' => $validated['cough'],
            'Fever' => $validated['fever'],
            'Shortness_of_breath' => $validated['shortness_of_breath'],
            'Chest_pain' => $validated['chest_pain'],
            'Fatigue' => $validated['fatigue'],
            'Confusion' => $validated['confusion'],
            'Crackles' => $validated['crackles'],
            'Sputum_color' => $validated['sputum_color'],
        ]);

        $parsedNumeric = $diagnosis['parsedNumeric'];
        $spo2Imputed = (bool) ($parsedNumeric['Oxygen_saturation']['wasImputed'] ?? false);

        $explanationJson = [
            'k' => $diagnosis['k'],
            'totalCases' => $diagnosis['totalCases'],
            'isPositive' => $diagnosis['isPositive'],
            'voting' => $diagnosis['voting'],
            'alasanCbr' => $diagnosis['alasanCbr'],
            'top3Features' => $diagnosis['top3Features'],
            'faktorPneumonia' => $diagnosis['faktorPneumonia'],
            'faktorNormal' => $diagnosis['faktorNormal'],
            'imputedFields' => $diagnosis['imputedFields'],
            'parsedNumeric' => $parsedNumeric,
        ];

        $examination = Examination::create([
            'nama_pasien' => $validated['nama_pasien'],
            'gender' => $validated['gender'],
            'age' => $parsedNumeric['Age']['value'],
            'temperature' => $parsedNumeric['Temperature']['value'],
            'oxygen_saturation' => $spo2Imputed ? null : $parsedNumeric['Oxygen_saturation']['value'],
            'cough' => $validated['cough'],
            'fever' => $validated['fever'],
            'shortness_of_breath' => $validated['shortness_of_breath'],
            'chest_pain' => $validated['chest_pain'],
            'fatigue' => $validated['fatigue'],
            'confusion' => $validated['confusion'],
            'crackles' => $validated['crackles'],
            'sputum_color' => $validated['sputum_color'],
            'diagnosis_code' => $diagnosis['prediction'],
            'status_diagnosis' => $diagnosis['statusLabel'],
            'confidence_pct' => $diagnosis['confidencePct'],
            'top_similarity_pct' => $diagnosis['topSimilarityPct'],
            'explanation_json' => $explanationJson,
            'neighbors_json' => $diagnosis['neighbors'],
        ]);

        return response()->json([
            'message' => 'Pemeriksaan berhasil diproses dan disimpan.',
            'data' => $examination,
        ], 201);
    }

    /**
     * DELETE /api/examinations/{id}
     */
    public function destroy(int $id): JsonResponse
    {
        $examination = Examination::query()->findOrFail($id);
        $examination->delete();

        return response()->json([
            'message' => 'Riwayat pemeriksaan berhasil dihapus.',
        ]);
    }

    /**
     * DELETE /api/examinations
     */
    public function destroyAll(): JsonResponse
    {
        $deletedCount = Examination::query()->delete();

        return response()->json([
            'message' => 'Seluruh riwayat pemeriksaan berhasil dihapus.',
            'deleted_count' => $deletedCount,
        ]);
    }

    /**
     * Normalisasi key payload agar mendukung snake_case maupun PascalCase (format frontend).
     *
     * @param  array<string, mixed>  $input
     * @return array<string, mixed>
     */
    private function normalizePayloadKeys(array $input): array
    {
        $normalized = $input;

        foreach (self::KEY_ALIASES as $pascalKey => $snakeKey) {
            if (! array_key_exists($snakeKey, $normalized) && array_key_exists($pascalKey, $normalized)) {
                $normalized[$snakeKey] = $normalized[$pascalKey];
            }
        }

        return $normalized;
    }

    private function categoricalRule(string $field): \Closure
    {
        $allowed = self::CATEGORICAL_OPTIONS[$field];
        $allowedLabels = implode(', ', array_values($allowed));

        return static function (string $attribute, mixed $value, \Closure $fail) use ($allowed, $allowedLabels): void {
            if (! is_string($value) || ! array_key_exists(strtolower(trim($value)), $allowed)) {
                $fail("Nilai {$attribute} harus salah satu dari: {$allowedLabels}.");
            }
        };
    }

    private function numericRangeRule(string $label, float $min, float $max, bool $isTemperature): \Closure
    {
        return function (string $attribute, mixed $value, \Closure $fail) use ($label, $min, $max, $isTemperature): void {
            if ($value === null || (is_string($value) && trim($value) === '')) {
                return;
            }

            $parsed = $this->knnService->parseOptionalNumeric($value, $isTemperature);
            if ($parsed === null) {
                $fail("{$label} harus berupa angka yang valid.");

                return;
            }

            if ($parsed < $min || $parsed > $max) {
                $fail("{$label} harus berada pada rentang {$min} sampai {$max}.");
            }
        };
    }
}
