<?php

namespace Tests\Feature;

use App\Models\Examination;
use Database\Seeders\KnnDatasetSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class ExaminationApiTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(KnnDatasetSeeder::class);
    }

    public function test_stats_endpoint_returns_dataset_and_examination_counts(): void
    {
        $response = $this->getJson('/api/stats');

        $response->assertOk()
            ->assertExactJson([
                'reference_cases' => 710,
                'k_value' => 5,
                'examinations' => 0,
            ]);
    }

    public function test_severe_positive_case_predicts_positif_pneumonia_with_exact_js_parity(): void
    {
        $payload = [
            'nama_pasien' => 'Budi Santoso',
            'gender' => 'M',
            'age' => '54',
            'temperature' => '39.2',
            'oxygen_saturation' => '89',
            'cough' => 'Wet',
            'shortness_of_breath' => 'Moderate',
            'crackles' => 'Yes',
            'sputum_color' => 'Green',
            'fever' => 'High',
            'chest_pain' => 'Moderate',
            'fatigue' => 'Moderate',
            'confusion' => 'No',
        ];

        $response = $this->postJson('/api/examinations', $payload);

        $response->assertCreated()
            ->assertJsonPath('data.nama_pasien', 'Budi Santoso')
            ->assertJsonPath('data.diagnosis_code', 1)
            ->assertJsonPath('data.status_diagnosis', 'POSITIF PNEUMONIA')
            ->assertJsonPath('data.confidence_pct', 100)
            ->assertJsonPath('data.top_similarity_pct', 86.08)
            ->assertJsonPath('data.explanation_json.k', 5)
            ->assertJsonPath('data.explanation_json.totalCases', 710)
            ->assertJsonPath('data.explanation_json.isPositive', true)
            ->assertJsonPath('data.explanation_json.voting.positiveCount', 5)
            ->assertJsonPath('data.explanation_json.voting.negativeCount', 0)
            ->assertJsonPath('data.explanation_json.voting.weightYes', 400.03)
            ->assertJsonPath('data.explanation_json.voting.weightNo', 0)
            ->assertJsonPath('data.explanation_json.top3Features.0.label', 'Suhu Tubuh')
            ->assertJsonPath('data.explanation_json.top3Features.0.contributionScore', 17.5)
            ->assertJsonPath('data.explanation_json.top3Features.1.label', 'Kelelahan')
            ->assertJsonPath('data.explanation_json.top3Features.1.contributionScore', 14.54)
            ->assertJsonPath('data.explanation_json.top3Features.2.label', 'Batuk')
            ->assertJsonPath('data.explanation_json.top3Features.2.contributionScore', 10.72)
            ->assertJsonCount(5, 'data.neighbors_json');

        $neighbors = $response->json('data.neighbors_json');
        $this->assertArrayHasKey('summary', $neighbors[0]);
        $this->assertArrayHasKey('Temperature', $neighbors[0]['summary']);
        $this->assertArrayHasKey('Oxygen_saturation', $neighbors[0]['summary']);

        $this->assertDatabaseHas('examinations', [
            'nama_pasien' => 'Budi Santoso',
            'diagnosis_code' => 1,
            'status_diagnosis' => 'POSITIF PNEUMONIA',
        ]);
    }

    public function test_normal_case_predicts_negatif_with_exact_js_parity(): void
    {
        $payload = [
            'nama_pasien' => 'Siti Aminah',
            'Gender' => 'F',
            'Age' => '28',
            'Temperature' => '36.6',
            'Oxygen_saturation' => '98',
            'Cough' => 'None',
            'Shortness_of_breath' => 'None',
            'Crackles' => 'No',
            'Sputum_color' => 'None',
            'Fever' => 'None',
            'Chest_pain' => 'None',
            'Fatigue' => 'None',
            'Confusion' => 'No',
        ];

        $response = $this->postJson('/api/examinations', $payload);

        $response->assertCreated()
            ->assertJsonPath('data.nama_pasien', 'Siti Aminah')
            ->assertJsonPath('data.diagnosis_code', 0)
            ->assertJsonPath('data.status_diagnosis', 'NEGATIF (TIDAK PNEUMONIA)')
            ->assertJsonPath('data.confidence_pct', 79.91)
            ->assertJsonPath('data.top_similarity_pct', 86.78)
            ->assertJsonPath('data.explanation_json.voting.positiveCount', 1)
            ->assertJsonPath('data.explanation_json.voting.negativeCount', 4)
            ->assertJsonPath('data.explanation_json.voting.weightYes', 85.08)
            ->assertJsonPath('data.explanation_json.voting.weightNo', 338.43)
            ->assertJsonPath('data.explanation_json.top3Features.0.label', 'Suhu Tubuh')
            ->assertJsonPath('data.explanation_json.top3Features.0.contributionScore', 19.32)
            ->assertJsonPath('data.explanation_json.top3Features.1.label', 'Demam')
            ->assertJsonPath('data.explanation_json.top3Features.1.contributionScore', 11.42)
            ->assertJsonPath('data.explanation_json.top3Features.2.label', 'Batuk')
            ->assertJsonPath('data.explanation_json.top3Features.2.contributionScore', 10.72)
            ->assertJsonCount(5, 'data.neighbors_json');

        $this->assertDatabaseHas('examinations', [
            'nama_pasien' => 'Siti Aminah',
            'diagnosis_code' => 0,
            'status_diagnosis' => 'NEGATIF (TIDAK PNEUMONIA)',
        ]);
    }

    public function test_edge_case_temperature_guard_comma_decimal_and_spo2_imputation(): void
    {
        $base = [
            'nama_pasien' => 'Andi Wijaya',
            'gender' => 'm',
            'age' => '45',
            'temperature' => '392',
            'oxygen_saturation' => '',
            'cough' => 'wet',
            'shortness_of_breath' => 'moderate',
            'crackles' => 'yes',
            'sputum_color' => 'green',
            'fever' => 'high',
            'chest_pain' => 'mild',
            'fatigue' => 'moderate',
            'confusion' => 'no',
        ];

        $resGuard = $this->postJson('/api/examinations', $base);
        $resGuard->assertCreated()
            ->assertJsonPath('data.diagnosis_code', 1)
            ->assertJsonPath('data.temperature', 39.2)
            ->assertJsonPath('data.oxygen_saturation', null)
            ->assertJsonPath('data.confidence_pct', 100)
            ->assertJsonPath('data.top_similarity_pct', 82.73)
            ->assertJsonPath('data.explanation_json.parsedNumeric.Temperature.value', 39.2)
            ->assertJsonPath('data.explanation_json.parsedNumeric.Oxygen_saturation.value', 93)
            ->assertJsonPath('data.explanation_json.parsedNumeric.Oxygen_saturation.wasImputed', true);

        $resComma = $this->postJson('/api/examinations', array_merge($base, [
            'nama_pasien' => 'Andi Wijaya Comma',
            'temperature' => '39,2',
        ]));

        $resComma->assertCreated()
            ->assertJsonPath('data.confidence_pct', $resGuard->json('data.confidence_pct'))
            ->assertJsonPath('data.top_similarity_pct', $resGuard->json('data.top_similarity_pct'));
    }

    public function test_validation_rejects_missing_nama_pasien_and_invalid_fields(): void
    {
        $response = $this->postJson('/api/examinations', [
            'nama_pasien' => '',
            'gender' => 'X',
            'temperature' => '55',
        ]);

        $response->assertUnprocessable()
            ->assertJsonValidationErrors(['nama_pasien', 'gender', 'temperature', 'cough']);
    }

    public function test_crud_endpoints_for_examinations(): void
    {
        $first = $this->postJson('/api/examinations', [
            'nama_pasien' => 'Pasien Pertama',
            'gender' => 'F',
            'age' => 28,
            'temperature' => 36.6,
            'oxygen_saturation' => 98,
            'cough' => 'None',
            'fever' => 'None',
            'shortness_of_breath' => 'None',
            'chest_pain' => 'None',
            'fatigue' => 'None',
            'confusion' => 'No',
            'crackles' => 'No',
            'sputum_color' => 'None',
        ])->assertCreated()->json('data.id');

        $this->travel(1)->seconds();

        $second = $this->postJson('/api/examinations', [
            'nama_pasien' => 'Pasien Kedua',
            'gender' => 'M',
            'age' => 54,
            'temperature' => 39.2,
            'oxygen_saturation' => 89,
            'cough' => 'Wet',
            'fever' => 'High',
            'shortness_of_breath' => 'Moderate',
            'chest_pain' => 'Moderate',
            'fatigue' => 'Moderate',
            'confusion' => 'No',
            'crackles' => 'Yes',
            'sputum_color' => 'Green',
        ])->assertCreated()->json('data.id');

        // GET /api/examinations -> latest() first
        $this->getJson('/api/examinations')
            ->assertOk()
            ->assertJsonCount(2, 'data')
            ->assertJsonPath('data.0.id', $second)
            ->assertJsonPath('data.1.id', $first);

        // GET /api/examinations/{id}
        $this->getJson("/api/examinations/{$first}")
            ->assertOk()
            ->assertJsonPath('data.nama_pasien', 'Pasien Pertama');

        // DELETE /api/examinations/{id}
        $this->deleteJson("/api/examinations/{$first}")
            ->assertOk();
        $this->assertSame(1, Examination::query()->count());

        // DELETE /api/examinations
        $this->deleteJson('/api/examinations')
            ->assertOk()
            ->assertJsonPath('deleted_count', 1);
        $this->assertSame(0, Examination::query()->count());
    }

    public function test_cors_allows_vite_dev_origins(): void
    {
        $response = $this->withHeaders([
            'Origin' => 'http://localhost:5173',
        ])->getJson('/api/stats');

        $response->assertOk()
            ->assertHeader('Access-Control-Allow-Origin', 'http://localhost:5173');

        $response5174 = $this->withHeaders([
            'Origin' => 'http://localhost:5174',
        ])->getJson('/api/stats');

        $response5174->assertOk()
            ->assertHeader('Access-Control-Allow-Origin', 'http://localhost:5174');
    }
}
