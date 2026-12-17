<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        Schema::create('knn_configs', function (Blueprint $table) {
            $table->id();
            $table->json('feature_cols');
            $table->json('numeric_cols');
            $table->json('encoding_maps');
            $table->json('numeric_medians');
            $table->json('feature_weights');
            $table->json('scaler_min');
            $table->json('scaler_max');
            $table->integer('k_value')->default(5);
            $table->timestamps();
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('knn_configs');
    }
};
