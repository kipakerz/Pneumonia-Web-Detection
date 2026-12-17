<?php

namespace Database\Seeders;

use App\Models\KnnConfig;
use App\Models\ReferenceCase;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;
use RuntimeException;

class KnnDatasetSeeder extends Seeder
{
    /**
     * Seed knn_configs and reference_cases from cbr_pneumonia_web.json.
     */
    public function run(): void
    {
        $paths = [
            database_path('seeders/data/cbr_pneumonia_web.json'),
            base_path('../public/cbr_pneumonia_web.json'),
        ];

        $datasetPath = null;
        foreach ($paths as $path) {
            if (is_file($path)) {
                $datasetPath = $path;
                break;
            }
        }

        if ($datasetPath === null) {
            throw new RuntimeException('Dataset file cbr_pneumonia_web.json not found.');
        }

        $raw = file_get_contents($datasetPath);
        if ($raw === false) {
            throw new RuntimeException("Failed to read dataset file: {$datasetPath}");
        }

        $data = json_decode($raw, true, 512, JSON_THROW_ON_ERROR);

        $caseBaseX = $data['case_base_X'] ?? [];
        $caseBaseY = $data['case_base_y'] ?? [];

        if (count($caseBaseX) === 0 || count($caseBaseX) !== count($caseBaseY)) {
            throw new RuntimeException('Invalid dataset: case_base_X and case_base_y count mismatch.');
        }

        DB::transaction(function () use ($data, $caseBaseX, $caseBaseY): void {
            KnnConfig::query()->delete();
            ReferenceCase::query()->delete();

            KnnConfig::create([
                'feature_cols' => $data['feature_cols'],
                'numeric_cols' => $data['numeric_cols'],
                'encoding_maps' => $data['encoding_maps'],
                'numeric_medians' => $data['numeric_medians'],
                'feature_weights' => $data['feature_weights'],
                'scaler_min' => $data['scaler_min'],
                'scaler_max' => $data['scaler_max'],
                'k_value' => 5,
            ]);

            $now = now();
            $rows = [];

            foreach ($caseBaseX as $index => $vector) {
                $rows[] = [
                    'case_code' => sprintf('D-%04d', $index + 1),
                    'feature_vector' => json_encode($vector, JSON_THROW_ON_ERROR),
                    'diagnosis' => (int) $caseBaseY[$index],
                    'created_at' => $now,
                    'updated_at' => $now,
                ];
            }

            foreach (array_chunk($rows, 100) as $chunk) {
                ReferenceCase::insert($chunk);
            }
        });

        $this->command?->info(sprintf(
            'Seeded 1 knn_configs row (k_value = 5) and %d reference_cases rows.',
            count($caseBaseX)
        ));
    }
}
