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
        Schema::create('examinations', function (Blueprint $table) {
            $table->id();
            $table->string('nama_pasien', 120);
            $table->string('gender');
            $table->float('age');
            $table->float('temperature');
            $table->float('oxygen_saturation')->nullable();
            $table->string('cough');
            $table->string('fever');
            $table->string('shortness_of_breath');
            $table->string('chest_pain');
            $table->string('fatigue');
            $table->string('confusion');
            $table->string('crackles');
            $table->string('sputum_color');
            $table->tinyInteger('diagnosis_code')->index()->comment('0 = Negatif, 1 = Positif');
            $table->string('status_diagnosis');
            $table->float('confidence_pct');
            $table->float('top_similarity_pct');
            $table->json('explanation_json');
            $table->json('neighbors_json');
            $table->timestamps();
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('examinations');
    }
};
