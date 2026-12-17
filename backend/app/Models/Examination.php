<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Examination extends Model
{
    protected $table = 'examinations';

    protected $fillable = [
        'nama_pasien',
        'gender',
        'age',
        'temperature',
        'oxygen_saturation',
        'cough',
        'fever',
        'shortness_of_breath',
        'chest_pain',
        'fatigue',
        'confusion',
        'crackles',
        'sputum_color',
        'diagnosis_code',
        'status_diagnosis',
        'confidence_pct',
        'top_similarity_pct',
        'explanation_json',
        'neighbors_json',
    ];

    protected function casts(): array
    {
        return [
            'age' => 'float',
            'temperature' => 'float',
            'oxygen_saturation' => 'float',
            'diagnosis_code' => 'integer',
            'confidence_pct' => 'float',
            'top_similarity_pct' => 'float',
            'explanation_json' => 'array',
            'neighbors_json' => 'array',
        ];
    }
}
