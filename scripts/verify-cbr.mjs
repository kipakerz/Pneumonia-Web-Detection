import fs from 'node:fs';
import path from 'node:path';
import {
  runCbrDiagnosis,
  EXAMPLE_POSITIVE_CASE,
  EXAMPLE_NEGATIVE_CASE,
  FIXED_K,
} from '../src/utils/cbrEngine.js';

const jsonPath = path.resolve('public/cbr_pneumonia_web.json');
const bundle = JSON.parse(fs.readFileSync(jsonPath, 'utf-8'));

console.log(`Loaded case base: ${bundle.case_base_X.length} cases, K locked at ${FIXED_K} (json default_k=${bundle.default_k})`);

// 1. Positive example
const posRes = runCbrDiagnosis(EXAMPLE_POSITIVE_CASE, bundle);
console.log('\n[Test 1] Contoh Positif:', {
  status: posRes.statusLabel,
  confidence: posRes.confidencePct,
  topSim: posRes.topSimilarityPct,
  voting: posRes.voting,
  top3: posRes.top3Features.map((f) => `${f.label} (${f.contributionScore})`),
});
if (posRes.prediction !== 1) {
  throw new Error('Expected EXAMPLE_POSITIVE_CASE to predict 1 (POSITIF PNEUMONIA)');
}

// 2. Negative example
const negRes = runCbrDiagnosis(EXAMPLE_NEGATIVE_CASE, bundle);
console.log('\n[Test 2] Contoh Negatif:', {
  status: negRes.statusLabel,
  confidence: negRes.confidencePct,
  topSim: negRes.topSimilarityPct,
  voting: negRes.voting,
  top3: negRes.top3Features.map((f) => `${f.label} (${f.contributionScore})`),
});
if (negRes.prediction !== 0) {
  throw new Error('Expected EXAMPLE_NEGATIVE_CASE to predict 0 (NEGATIF)');
}

// 3. Edge case: comma temperature + >100 temperature guard + empty SpO2 + case-insensitive strings
const edgeInput = {
  Gender: 'm',
  Age: '45',
  Temperature: '392', // should become 39.2
  Oxygen_saturation: '', // should impute to median 93.0
  Cough: 'wet',
  Shortness_of_breath: 'moderate',
  Crackles: 'yes',
  Sputum_color: 'green',
  Fever: 'high',
  Chest_pain: 'mild',
  Fatigue: 'moderate',
  Confusion: 'no',
};
const edgeRes = runCbrDiagnosis(edgeInput, bundle);
console.log('\n[Test 3] Edge Case (Temp=392, SpO2 empty, lowercase):', {
  status: edgeRes.statusLabel,
  confidence: edgeRes.confidencePct,
  topSim: edgeRes.topSimilarityPct,
  parsedTemp: edgeRes.parsedNumeric.Temperature.value,
  parsedSpo2: edgeRes.parsedNumeric.Oxygen_saturation,
});
if (edgeRes.parsedNumeric.Temperature.value !== 39.2) {
  throw new Error(`Expected temp 39.2, got ${edgeRes.parsedNumeric.Temperature.value}`);
}
if (edgeRes.parsedNumeric.Oxygen_saturation.value !== 93 || !edgeRes.parsedNumeric.Oxygen_saturation.wasImputed) {
  throw new Error('Expected SpO2 to be imputed to 93');
}

// 4. Comma decimal check
const commaInput = { ...edgeInput, Temperature: '39,2' };
const commaRes = runCbrDiagnosis(commaInput, bundle);
if (
  commaRes.confidencePct !== edgeRes.confidencePct ||
  commaRes.topSimilarityPct !== edgeRes.topSimilarityPct
) {
  throw new Error('Comma decimal temperature mismatch with 392 guard');
}

console.log('\nALL CBR ENGINE CHECKS PASSED.');
