export const DEFAULT_K = 5;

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
