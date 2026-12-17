/**
 * Mesin Case-Based Reasoning (CBR) Skrining Pneumonia
 * Implementasi 100% client-side, selaras dengan skema cbr_pneumonia_web.json.
 */

export const FIXED_K = 5;

export const FEATURE_LABELS_ID = {
  Gender: 'Jenis Kelamin',
  Age: 'Usia',
  Cough: 'Batuk',
  Fever: 'Demam',
  Shortness_of_breath: 'Sesak Napas',
  Chest_pain: 'Nyeri Dada',
  Fatigue: 'Kelelahan',
  Confusion: 'Penurunan Kesadaran / Linglung',
  Oxygen_saturation: 'Saturasi Oksigen (SpO2)',
  Crackles: 'Suara Napas Tambahan (Crackles)',
  Sputum_color: 'Warna Dahak',
  Temperature: 'Suhu Tubuh',
};

export const VALUE_LABELS_ID = {
  Gender: { M: 'Laki-laki', F: 'Perempuan' },
  Cough: { None: 'Tidak Ada', Dry: 'Kering', Wet: 'Berdahak', Bloody: 'Berdarah' },
  Fever: { None: 'Tidak Ada', Low: 'Ringan', Moderate: 'Sedang', High: 'Tinggi' },
  Shortness_of_breath: { None: 'Tidak Ada', Mild: 'Ringan', Moderate: 'Sedang', Severe: 'Berat' },
  Chest_pain: { None: 'Tidak Ada', Mild: 'Ringan', Moderate: 'Sedang', Severe: 'Berat' },
  Fatigue: { None: 'Tidak Ada', Mild: 'Ringan', Moderate: 'Sedang', Severe: 'Berat' },
  Confusion: { No: 'Tidak', Yes: 'Ya' },
  Crackles: { No: 'Tidak', Yes: 'Ya' },
  Sputum_color: {
    None: 'Tidak Ada',
    Clear: 'Bening',
    Yellow: 'Kuning',
    Green: 'Hijau',
    Bloody: 'Berdarah',
  },
};

export const DEFAULT_FORM_VALUES = {
  patientName: '',
  Gender: 'M',
  Age: '',
  Temperature: '',
  Oxygen_saturation: '',
  Cough: 'None',
  Shortness_of_breath: 'None',
  Crackles: 'No',
  Sputum_color: 'None',
  Fever: 'None',
  Chest_pain: 'None',
  Fatigue: 'None',
  Confusion: 'No',
};

export const EXAMPLE_POSITIVE_CASE = {
  patientName: 'Budi Santoso',
  Gender: 'M',
  Age: '54',
  Temperature: '39.2',
  Oxygen_saturation: '89',
  Cough: 'Wet',
  Shortness_of_breath: 'Moderate',
  Crackles: 'Yes',
  Sputum_color: 'Green',
  Fever: 'High',
  Chest_pain: 'Moderate',
  Fatigue: 'Moderate',
  Confusion: 'No',
};

export const EXAMPLE_NEGATIVE_CASE = {
  patientName: 'Siti Rahma',
  Gender: 'F',
  Age: '28',
  Temperature: '36.6',
  Oxygen_saturation: '98',
  Cough: 'None',
  Shortness_of_breath: 'None',
  Crackles: 'No',
  Sputum_color: 'None',
  Fever: 'None',
  Chest_pain: 'None',
  Fatigue: 'None',
  Confusion: 'No',
};

function clamp(val, min, max) {
  return Math.min(max, Math.max(min, val));
}

function roundTo(val, decimals = 2) {
  const factor = 10 ** decimals;
  return Math.round((val + Number.EPSILON) * factor) / factor;
}

/**
 * Mem-parse angka input form (menerima koma maupun titik).
 * Mengembalikan null bila kosong atau tidak valid.
 */
export function parseOptionalNumeric(rawValue, { isTemperature = false } = {}) {
  if (rawValue === null || rawValue === undefined) return null;
  if (typeof rawValue === 'number') {
    if (!Number.isFinite(rawValue)) return null;
    return isTemperature && rawValue > 100 ? rawValue / 10 : rawValue;
  }
  const trimmed = String(rawValue).trim();
  if (trimmed === '' || trimmed === '-') return null;
  const normalized = trimmed.replace(',', '.');
  const parsed = Number(normalized);
  if (!Number.isFinite(parsed)) return null;
  return isTemperature && parsed > 100 ? parsed / 10 : parsed;
}

/**
 * Validasi struktur minimal JSON basis kasus.
 */
export function validateModelBundle(bundle) {
  const requiredKeys = [
    'feature_cols',
    'numeric_cols',
    'encoding_maps',
    'numeric_medians',
    'feature_weights',
    'scaler_min',
    'scaler_max',
    'case_base_X',
    'case_base_y',
  ];
  if (!bundle || typeof bundle !== 'object') {
    throw new Error('Format data basis kasus tidak valid.');
  }
  for (const key of requiredKeys) {
    if (!(key in bundle)) {
      throw new Error(`Kunci wajib "${key}" tidak ditemukan pada data basis kasus.`);
    }
  }
  if (!Array.isArray(bundle.case_base_X) || bundle.case_base_X.length === 0) {
    throw new Error('Basis kasus (case_base_X) kosong atau tidak valid.');
  }
  if (bundle.case_base_X.length !== bundle.case_base_y.length) {
    throw new Error('Jumlah baris case_base_X dan case_base_y tidak cocok.');
  }
  return true;
}

/**
 * Normalisasi bobot fitur agar total tepat 1.0.
 */
export function normalizeWeights(weights, featureCount) {
  const arr =
    Array.isArray(weights) && weights.length === featureCount
      ? weights.map((w) => (Number.isFinite(Number(w)) && Number(w) >= 0 ? Number(w) : 0))
      : Array(featureCount).fill(1 / featureCount);

  const sum = arr.reduce((acc, v) => acc + v, 0);
  if (sum <= 0) {
    return Array(featureCount).fill(1 / featureCount);
  }
  return arr.map((v) => v / sum);
}

/**
 * Preprocessing input mentah menjadi vektor fitur ternormalisasi [0, 1].
 */
export function preprocessInput(rawInput, bundle) {
  const { feature_cols, numeric_cols, encoding_maps, numeric_medians, scaler_min, scaler_max } =
    bundle;

  const numericSet = new Set(numeric_cols);
  const vector = [];
  const parsedNumeric = {};
  const imputedFields = [];

  for (const col of feature_cols) {
    const rawVal = rawInput?.[col];

    if (numericSet.has(col)) {
      const isTemp = col === 'Temperature';
      const parsed = parseOptionalNumeric(rawVal, { isTemperature: isTemp });
      let finalNumeric;
      if (parsed === null) {
        finalNumeric = Number(numeric_medians[col]);
        imputedFields.push({
          field: col,
          label: FEATURE_LABELS_ID[col] || col,
          median: finalNumeric,
        });
      } else {
        finalNumeric = parsed;
      }
      parsedNumeric[col] = {
        value: finalNumeric,
        wasImputed: parsed === null,
      };

      const minVal = Number(scaler_min[col]);
      const maxVal = Number(scaler_max[col]);
      const span = maxVal - minVal;
      const scaled = span > 0 ? (finalNumeric - minVal) / span : 0;
      vector.push(clamp(scaled, 0, 1));
    } else {
      const colMap = encoding_maps[col] || {};
      const lowerMap = {};
      for (const [k, v] of Object.entries(colMap)) {
        lowerMap[k.toLowerCase()] = Number(v);
      }
      const key = typeof rawVal === 'string' ? rawVal.trim().toLowerCase() : '';
      const encoded = Object.prototype.hasOwnProperty.call(lowerMap, key) ? lowerMap[key] : 0.0;
      vector.push(encoded);
    }
  }

  return {
    vector,
    parsedNumeric,
    imputedFields,
  };
}

/**
 * Mendekode fitur dari vektor ternormalisasi basis kasus ke bentuk terbaca manusia.
 */
function decodeCaseSummary(caseVec, bundle) {
  const { feature_cols, numeric_cols, encoding_maps, scaler_min, scaler_max } = bundle;
  const numericSet = new Set(numeric_cols);
  const decoded = {};

  feature_cols.forEach((col, idx) => {
    const val = caseVec[idx];
    if (numericSet.has(col)) {
      const minVal = Number(scaler_min[col]);
      const maxVal = Number(scaler_max[col]);
      const raw = minVal + val * (maxVal - minVal);
      if (col === 'Age') {
        decoded[col] = `${Math.round(raw)} th`;
      } else if (col === 'Temperature') {
        decoded[col] = `${raw.toFixed(1)} °C`;
      } else if (col === 'Oxygen_saturation') {
        decoded[col] = `${Math.round(raw)}%`;
      } else {
        decoded[col] = raw.toFixed(1);
      }
    } else {
      const colMap = encoding_maps[col] || {};
      let closestKey = '';
      let closestDiff = Infinity;
      for (const [k, v] of Object.entries(colMap)) {
        const diff = Math.abs(Number(v) - val);
        if (diff < closestDiff) {
          closestDiff = diff;
          closestKey = k;
        }
      }
      decoded[col] = VALUE_LABELS_ID[col]?.[closestKey] || closestKey || '-';
    }
  });

  return decoded;
}

/**
 * Menyusun analisis gejala klinis pasien yang mengarah ke pneumonia vs faktor normal/aman.
 */
function analyzeClinicalFactors(rawInput, parsedNumeric) {
  const getStr = (key) => {
    const v = rawInput?.[key];
    return typeof v === 'string' ? v.trim().toLowerCase() : '';
  };

  const faktorPneumonia = [];
  const faktorNormal = [];

  // Batuk
  const cough = getStr('Cough');
  if (cough === 'bloody') {
    faktorPneumonia.push('Mengalami batuk berdarah');
  } else if (cough === 'wet') {
    faktorPneumonia.push('Mengalami batuk berdahak');
  } else if (cough === 'dry') {
    faktorPneumonia.push('Mengalami batuk kering');
  } else {
    faktorNormal.push('Tidak mengalami batuk');
  }

  // Demam
  const fever = getStr('Fever');
  if (fever === 'high') {
    faktorPneumonia.push('Demam tinggi');
  } else if (fever === 'moderate') {
    faktorPneumonia.push('Demam sedang');
  } else if (fever === 'low') {
    faktorNormal.push('Demam ringan');
  } else {
    faktorNormal.push('Tidak mengalami demam');
  }

  // Suhu tubuh
  const tempInfo = parsedNumeric.Temperature;
  if (tempInfo) {
    const tempStr = tempInfo.value.toFixed(1).replace('.', ',');
    const suffix = tempInfo.wasImputed ? ' (nilai rata-rata otomatis)' : '';
    if (tempInfo.value >= 38.0) {
      faktorPneumonia.push(`Suhu tubuh tinggi (${tempStr} °C)${suffix}`);
    } else {
      faktorNormal.push(`Suhu tubuh masih normal (${tempStr} °C)${suffix}`);
    }
  }

  // Saturasi Oksigen
  const spo2Info = parsedNumeric.Oxygen_saturation;
  if (spo2Info) {
    const spo2Str = spo2Info.value.toFixed(1).replace('.', ',');
    const suffix = spo2Info.wasImputed ? ' (nilai rata-rata otomatis)' : '';
    if (spo2Info.value < 95) {
      faktorPneumonia.push(`Kadar oksigen darah rendah (${spo2Str}%, di bawah 95%)${suffix}`);
    } else {
      faktorNormal.push(`Kadar oksigen darah normal (${spo2Str}%)${suffix}`);
    }
  }

  // Sesak Napas
  const sob = getStr('Shortness_of_breath');
  if (sob === 'severe') {
    faktorPneumonia.push('Sesak napas berat');
  } else if (sob === 'moderate') {
    faktorPneumonia.push('Sesak napas sedang');
  } else if (sob === 'mild') {
    faktorPneumonia.push('Sesak napas ringan');
  } else {
    faktorNormal.push('Tidak mengalami sesak napas');
  }

  // Suara Napas Tambahan (Crackles)
  if (getStr('Crackles') === 'yes') {
    faktorPneumonia.push('Terdengar suara napas tambahan (crackles)');
  } else {
    faktorNormal.push('Tidak terdengar suara napas tambahan (crackles)');
  }

  // Warna Dahak
  const sputum = getStr('Sputum_color');
  if (sputum === 'bloody') {
    faktorPneumonia.push('Dahak bercampur darah');
  } else if (sputum === 'yellow') {
    faktorPneumonia.push('Warna dahak kuning (mengindikasikan infeksi)');
  } else if (sputum === 'green') {
    faktorPneumonia.push('Warna dahak hijau (mengindikasikan infeksi)');
  } else if (sputum === 'clear') {
    faktorNormal.push('Dahak berwarna bening (normal)');
  } else {
    faktorNormal.push('Tidak mengeluarkan dahak');
  }

  // Nyeri Dada
  const chest = getStr('Chest_pain');
  if (chest === 'severe') {
    faktorPneumonia.push('Nyeri dada berat');
  } else if (chest === 'moderate') {
    faktorPneumonia.push('Nyeri dada sedang');
  } else if (chest === 'mild') {
    faktorPneumonia.push('Nyeri dada ringan');
  } else {
    faktorNormal.push('Tidak mengalami nyeri dada');
  }

  // Kelelahan
  const fatigue = getStr('Fatigue');
  if (fatigue === 'severe') {
    faktorPneumonia.push('Tubuh terasa sangat lelah');
  } else if (fatigue === 'moderate') {
    faktorPneumonia.push('Mengalami kelelahan sedang');
  } else {
    faktorNormal.push(fatigue === 'mild' ? 'Mengalami kelelahan ringan' : 'Tidak mengalami kelelahan');
  }

  // Penurunan Kesadaran / Linglung
  if (getStr('Confusion') === 'yes') {
    faktorPneumonia.push('Mengalami penurunan kesadaran atau linglung');
  } else {
    faktorNormal.push('Kesadaran normal (tidak linglung)');
  }

  return { faktorPneumonia, faktorNormal };
}

/**
 * Menjalankan siklus Retrieve + Reuse CBR (terkunci di K = 5) beserta Explainability lengkap.
 */
export function runCbrDiagnosis(rawInput, bundle) {
  validateModelBundle(bundle);

  const { feature_cols, feature_weights, case_base_X, case_base_y } = bundle;
  const k = Math.min(FIXED_K, case_base_y.length);
  const weights = normalizeWeights(feature_weights, feature_cols.length);

  const { vector: queryVec, parsedNumeric, imputedFields } = preprocessInput(rawInput, bundle);

  // 1. RETRIEVE: hitung weighted Euclidean distance & similarity untuk seluruh 710 kasus
  const scoredCases = case_base_X.map((caseVec, idx) => {
    let weightedSumSq = 0;
    for (let i = 0; i < queryVec.length; i += 1) {
      const diff = queryVec[i] - caseVec[i];
      weightedSumSq += weights[i] * diff * diff;
    }
    const distance = Math.sqrt(clamp(weightedSumSq, 0, 1));
    const similarity = (1 - distance) * 100;
    return {
      caseIndex: idx,
      caseCode: `K-${String(idx + 1).padStart(3, '0')}`,
      distance,
      similarity,
      label: Number(case_base_y[idx]),
    };
  });

  // Urutkan jarak terkecil (stabil berdasarkan indeks asli)
  scoredCases.sort((a, b) => {
    if (a.distance !== b.distance) return a.distance - b.distance;
    return a.caseIndex - b.caseIndex;
  });

  const topK = scoredCases.slice(0, k).map((item, rank) => {
    const decoded = decodeCaseSummary(case_base_X[item.caseIndex], bundle);
    return {
      rank: rank + 1,
      caseIndex: item.caseIndex,
      caseCode: item.caseCode,
      distance: roundTo(item.distance, 6),
      similarity: roundTo(item.similarity, 2),
      rawSimilarity: item.similarity,
      label: item.label,
      labelText: item.label === 1 ? 'Positif Pneumonia' : 'Negatif (Tidak Pneumonia)',
      summary: decoded,
    };
  });

  // 2. REUSE: Similarity-Weighted Voting dari K = 5 kasus terdekat
  let weightYes = 0;
  let weightNo = 0;
  let positiveCount = 0;
  let negativeCount = 0;

  for (const nb of topK) {
    if (nb.label === 1) {
      weightYes += nb.rawSimilarity;
      positiveCount += 1;
    } else {
      weightNo += nb.rawSimilarity;
      negativeCount += 1;
    }
  }

  const totalWeight = weightYes + weightNo;
  let prediction;
  let confidencePct;

  if (totalWeight > 0) {
    prediction = weightYes >= weightNo ? 1 : 0;
    const winnerWeight = prediction === 1 ? weightYes : weightNo;
    confidencePct = (winnerWeight / totalWeight) * 100;
  } else {
    prediction = positiveCount >= negativeCount ? 1 : 0;
    confidencePct = (Math.max(positiveCount, negativeCount) / k) * 100;
  }

  const isPositive = prediction === 1;
  const statusLabel = isPositive ? 'POSITIF PNEUMONIA' : 'NEGATIF (TIDAK PNEUMONIA)';
  const topSimilarityPct = topK.length > 0 ? topK[0].similarity : 0;

  // 3. EXPLAINABILITY
  // 3a. Ringkasan voting 5 kasus terdekat
  const roundedWeightYes = roundTo(weightYes, 2);
  const roundedWeightNo = roundTo(weightNo, 2);
  const alasanCbr = isPositive
    ? `Dari ${k} data pasien paling mirip pada metode KNN, ${positiveCount} pasien terdiagnosis Positif Pneumonia (bobot kemiripan ${roundedWeightYes.toFixed(2).replace('.', ',')}%) dan ${negativeCount} pasien Negatif (bobot kemiripan ${roundedWeightNo.toFixed(2).replace('.', ',')}%), dengan tingkat kemiripan tertinggi ${topSimilarityPct.toFixed(2).replace('.', ',')}%.`
    : `Dari ${k} data pasien paling mirip pada metode KNN, ${negativeCount} pasien terdiagnosis Negatif/Normal (bobot kemiripan ${roundedWeightNo.toFixed(2).replace('.', ',')}%) dan ${positiveCount} pasien Positif Pneumonia (bobot kemiripan ${roundedWeightYes.toFixed(2).replace('.', ',')}%), dengan tingkat kemiripan tertinggi ${topSimilarityPct.toFixed(2).replace('.', ',')}%.`;

  // 3b. 3 Fitur paling berpengaruh terhadap kecocokan kasus teratas: w_i * (1 - |x_i - top1_i|)
  const top1Vec = case_base_X[topK[0].caseIndex];
  const top1Decoded = topK[0].summary;
  const featureContributions = feature_cols.map((col, idx) => {
    const closeness = 1 - Math.abs(queryVec[idx] - top1Vec[idx]);
    const contribution = weights[idx] * closeness;
    return {
      key: col,
      label: FEATURE_LABELS_ID[col] || col,
      weightPct: roundTo(weights[idx] * 100, 1),
      matchPct: roundTo(closeness * 100, 1),
      contributionScore: roundTo(contribution * 100, 2),
      rawContribution: contribution,
      topCaseValue: top1Decoded[col],
    };
  });

  featureContributions.sort((a, b) => b.rawContribution - a.rawContribution);
  const top3Features = featureContributions.slice(0, 3);

  // 3c. Daftar faktor gejala klinis pasien
  const { faktorPneumonia, faktorNormal } = analyzeClinicalFactors(rawInput, parsedNumeric);

  return {
    k,
    totalCases: case_base_y.length,
    prediction,
    isPositive,
    statusLabel,
    confidencePct: roundTo(confidencePct, 2),
    topSimilarityPct: roundTo(topSimilarityPct, 2),
    voting: {
      positiveCount,
      negativeCount,
      weightYes: roundedWeightYes,
      weightNo: roundedWeightNo,
    },
    alasanCbr,
    top3Features,
    faktorPneumonia,
    faktorNormal,
    neighbors: topK,
    imputedFields,
    parsedNumeric,
  };
}
