<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class ReferenceCase extends Model
{
    protected $table = 'reference_cases';

    protected $fillable = [
        'case_code',
        'feature_vector',
        'diagnosis',
    ];

    protected function casts(): array
    {
        return [
            'feature_vector' => 'array',
            'diagnosis' => 'integer',
        ];
    }
}
