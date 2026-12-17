<?php

use App\Http\Controllers\ExaminationController;
use Illuminate\Support\Facades\Route;

Route::get('/stats', [ExaminationController::class, 'stats']);

Route::get('/examinations', [ExaminationController::class, 'index']);
Route::post('/examinations', [ExaminationController::class, 'store']);
Route::delete('/examinations', [ExaminationController::class, 'destroyAll']);
Route::get('/examinations/{id}', [ExaminationController::class, 'show'])->whereNumber('id');
Route::delete('/examinations/{id}', [ExaminationController::class, 'destroy'])->whereNumber('id');
