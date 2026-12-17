<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class KnnConfig extends Model
{
    protected $table = 'knn_configs';

    protected $fillable = [
        'feature_cols',
        'numeric_cols',
        'encoding_maps',
        'numeric_medians',
        'feature_weights',
        'scaler_min',
        'scaler_max',
        'k_value',
    ];

    protected function casts(): array
    {
        return [
            'feature_cols' => 'array',
            'numeric_cols' => 'array',
            'encoding_maps' => 'array',
            'numeric_medians' => 'array',
            'feature_weights' => 'array',
            'scaler_min' => 'array',
            'scaler_max' => 'array',
            'k_value' => 'integer',
        ];
    }
}
