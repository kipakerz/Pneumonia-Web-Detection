import * as XLSX from 'xlsx';
import { VALUE_LABELS_ID } from '../constants/screening.js';

export const EXCEL_SHEET_NAME = 'Riwayat Pemeriksaan';

export const EXCEL_COLUMNS = [
  'No',
  'Tanggal & Waktu',
  'Nama Pasien',
  'Hasil Diagnosis',
  'Tingkat Keyakinan (%)',
  'Kemiripan Tertinggi (%)',
  'Jenis Kelamin',
  'Usia (Tahun)',
  'Suhu Tubuh (°C)',
  'SpO2 (%)',
  'Batuk',
  'Demam',
  'Sesak Napas',
  'Nyeri Dada',
  'Kelelahan',
  'Penurunan Kesadaran',
  'Suara Napas (Crackles)',
  'Warna Dahak',
];

function formatDateTimeId(isoString) {
  if (!isoString) return '-';
  try {
    const date = new Date(isoString);
    if (Number.isNaN(date.getTime())) return '-';

    const dateStr = new Intl.DateTimeFormat('id-ID', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    }).format(date);
    const timeStr = new Intl.DateTimeFormat('id-ID', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }).format(date);

    return `${dateStr}, ${timeStr.replace('.', ':')} WIB`;
  } catch {
    return '-';
  }
}

function formatNumericValue(value, decimals = 0) {
  if (value === null || value === undefined || value === '') return '-';
  const num = Number(value);
  if (!Number.isFinite(num)) return '-';
  return decimals === 0 ? Math.round(num) : Number(num.toFixed(decimals));
}

function mapCategoryLabel(featureKey, rawValue) {
  if (rawValue === null || rawValue === undefined || rawValue === '') return '-';
  return VALUE_LABELS_ID[featureKey]?.[rawValue] || String(rawValue);
}

/**
 * Membangun nama file Excel otomatis: Riwayat_Deteksi_Pneumonia_<YYYY-MM-DD>.xlsx
 */
export function buildHistoryExcelFilename(date = new Date()) {
  const validDate = date instanceof Date && !Number.isNaN(date.getTime()) ? date : new Date();
  const year = validDate.getFullYear();
  const month = String(validDate.getMonth() + 1).padStart(2, '0');
  const day = String(validDate.getDate()).padStart(2, '0');
  return `Riwayat_Deteksi_Pneumonia_${year}-${month}-${day}.xlsx`;
}

/**
 * Mengonversi array riwayat pemeriksaan dari database menjadi baris data Excel.
 */
export function buildHistoryExcelRows(items = []) {
  if (!Array.isArray(items)) return [];

  return items.map((item, index) => {
    const parsedNumeric = item?.explanation_json?.parsedNumeric || {};
    const rawAge = item?.age ?? parsedNumeric?.Age?.value;
    const rawTemp = item?.temperature ?? parsedNumeric?.Temperature?.value;
    const rawSpo2 = item?.oxygen_saturation ?? parsedNumeric?.Oxygen_saturation?.value;

    const diagnosisStatus =
      String(item?.status_diagnosis ?? '').trim() ||
      (Number(item?.diagnosis_code) === 1 ? 'Positif Pneumonia' : 'Negatif (Tidak Pneumonia)');

    const patientName = String(item?.nama_pasien ?? '').trim() || 'Pasien Tanpa Nama';

    return {
      No: index + 1,
      'Tanggal & Waktu': formatDateTimeId(item?.created_at),
      'Nama Pasien': patientName,
      'Hasil Diagnosis': diagnosisStatus,
      'Tingkat Keyakinan (%)': formatNumericValue(item?.confidence_pct, 1),
      'Kemiripan Tertinggi (%)': formatNumericValue(item?.top_similarity_pct, 1),
      'Jenis Kelamin': mapCategoryLabel('Gender', item?.gender),
      'Usia (Tahun)': formatNumericValue(rawAge, 0),
      'Suhu Tubuh (°C)': formatNumericValue(rawTemp, 1),
      'SpO2 (%)': formatNumericValue(rawSpo2, 0),
      Batuk: mapCategoryLabel('Cough', item?.cough),
      Demam: mapCategoryLabel('Fever', item?.fever),
      'Sesak Napas': mapCategoryLabel('Shortness_of_breath', item?.shortness_of_breath),
      'Nyeri Dada': mapCategoryLabel('Chest_pain', item?.chest_pain),
      Kelelahan: mapCategoryLabel('Fatigue', item?.fatigue),
      'Penurunan Kesadaran': mapCategoryLabel('Confusion', item?.confusion),
      'Suara Napas (Crackles)': mapCategoryLabel('Crackles', item?.crackles),
      'Warna Dahak': mapCategoryLabel('Sputum_color', item?.sputum_color),
    };
  });
}

/**
 * Menghitung lebar kolom otomatis berdasarkan panjang header dan isi sel terpanjang.
 */
function calculateAutoColumnWidths(columns, rows) {
  return columns.map((colName) => {
    let maxLength = colName.length;
    for (const row of rows) {
      const cellValue = row[colName];
      const cellLength = cellValue === null || cellValue === undefined ? 0 : String(cellValue).length;
      if (cellLength > maxLength) {
        maxLength = cellLength;
      }
    }
    return { wch: Math.min(Math.max(maxLength + 4, 6), 44) };
  });
}

/**
 * Membuat workbook XLSX berisi sheet "Riwayat Pemeriksaan".
 */
export function createHistoryWorkbook(items = []) {
  const rows = buildHistoryExcelRows(items);
  const worksheet = XLSX.utils.json_to_sheet(rows, { header: EXCEL_COLUMNS });
  worksheet['!cols'] = calculateAutoColumnWidths(EXCEL_COLUMNS, rows);

  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, EXCEL_SHEET_NAME);
  return workbook;
}

/**
 * Menghasilkan dan langsung mengunduh file .xlsx riwayat pemeriksaan.
 */
export function exportHistoryToExcel(items = []) {
  if (!Array.isArray(items) || items.length === 0) {
    return null;
  }
  const workbook = createHistoryWorkbook(items);
  const filename = buildHistoryExcelFilename(new Date());
  XLSX.writeFile(workbook, filename);
  return filename;
}
