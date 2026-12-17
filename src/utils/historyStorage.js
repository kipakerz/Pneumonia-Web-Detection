const STORAGE_KEY = 'cbr_pneumonia_screening_history_v1';
const MAX_HISTORY_ITEMS = 50;

export function loadHistory() {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed;
  } catch {
    return [];
  }
}

export function saveHistory(items) {
  try {
    const trimmed = Array.isArray(items) ? items.slice(0, MAX_HISTORY_ITEMS) : [];
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(trimmed));
    return true;
  } catch {
    return false;
  }
}

export function createHistoryEntry(formData, result) {
  const now = new Date();
  const patientName = String(formData.patientName ?? '').trim();
  return {
    id: `${now.getTime()}-${Math.random().toString(36).slice(2, 7)}`,
    timestamp: now.toISOString(),
    patientName,
    input: { ...formData, patientName },
    prediction: result.prediction,
    isPositive: result.isPositive,
    statusLabel: result.statusLabel,
    confidencePct: result.confidencePct,
    topSimilarityPct: result.topSimilarityPct,
    voting: result.voting,
    vitalsSummary: {
      age: result.parsedNumeric.Age?.value,
      ageImputed: result.parsedNumeric.Age?.wasImputed,
      temp: result.parsedNumeric.Temperature?.value,
      tempImputed: result.parsedNumeric.Temperature?.wasImputed,
      spo2: result.parsedNumeric.Oxygen_saturation?.value,
      spo2Imputed: result.parsedNumeric.Oxygen_saturation?.wasImputed,
    },
  };
}

export function clearAllHistory() {
  try {
    window.localStorage.removeItem(STORAGE_KEY);
    return true;
  } catch {
    return false;
  }
}
