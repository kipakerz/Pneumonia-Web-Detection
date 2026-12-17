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
        Schema::create('reference_cases', function (Blueprint $table) {
            $table->id();
            $table->string('case_code', 20)->unique();
            $table->json('feature_vector');
            $table->tinyInteger('diagnosis')->index()->comment('0 = Negatif, 1 = Positif');
            $table->timestamps();
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('reference_cases');
    }
};
