import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import { DEFAULT_K, VALUE_LABELS_ID } from '../constants/screening.js';

const FEATURE_TO_EXAM_KEY = {
  Gender: 'gender',
  Age: 'age',
  Temperature: 'temperature',
  Oxygen_saturation: 'oxygen_saturation',
  Cough: 'cough',
  Fever: 'fever',
  Shortness_of_breath: 'shortness_of_breath',
  Chest_pain: 'chest_pain',
  Fatigue: 'fatigue',
  Confusion: 'confusion',
  Crackles: 'crackles',
  Sputum_color: 'sputum_color',
};

const COLORS = {
  sage: [47, 93, 75], // #2F5D4B
  sageDark: [36, 83, 64], // #245340
  sageSoft: [234, 243, 238], // #EAF3EE
  sageBorder: [189, 216, 201], // #BDD8C9
  red: [166, 38, 38], // #A62626
  redSoft: [253, 241, 240], // #FDF1F0
  redBorder: [243, 196, 192], // #F3C4C0
  terracotta: [217, 93, 57], // #D95D39
  terracottaText: [158, 59, 30], // #9E3B1E
  terracottaSoft: [253, 240, 235], // #FDF0EB
  terracottaBorder: [245, 207, 194], // #F5CFC2
  textMain: [28, 43, 36], // #1C2B24
  textMuted: [82, 96, 88], // #526058
  surfaceWarm: [244, 239, 230], // #F4EFE6
  surfaceCream: [251, 248, 243], // #FBF8F3
  border: [230, 223, 211], // #E6DFD3
  white: [255, 255, 255],
};

function formatIdDecimal(val, decimals = 1) {
  if (val === null || val === undefined || val === '') return '-';
  if (!Number.isFinite(Number(val))) return '-';
  return Number(val).toFixed(decimals).replace('.', ',');
}

function formatPatientFeatureValue(featureKey, examination, parsedNumeric) {
  if (featureKey === 'Age') {
    const v = parsedNumeric?.Age?.value ?? examination?.age;
    return Number.isFinite(Number(v)) ? `${Math.round(Number(v))} th` : '-';
  }
  if (featureKey === 'Temperature') {
    const v = parsedNumeric?.Temperature?.value ?? examination?.temperature;
    return Number.isFinite(Number(v)) ? `${formatIdDecimal(v, 1)} °C` : '-';
  }
  if (featureKey === 'Oxygen_saturation') {
    const v = parsedNumeric?.Oxygen_saturation?.value ?? examination?.oxygen_saturation;
    return Number.isFinite(Number(v)) ? `${Math.round(Number(v))}%` : '-';
  }
  const snakeKey = FEATURE_TO_EXAM_KEY[featureKey];
  const raw = examination?.[snakeKey] ?? examination?.[featureKey];
  return VALUE_LABELS_ID[featureKey]?.[raw] || raw || '-';
}

function parseExamDate(isoString) {
  if (isoString) {
    const d = new Date(isoString);
    if (!Number.isNaN(d.getTime())) return d;
  }
  return new Date();
}

function formatDateTimeId(date) {
  try {
    const dateStr = new Intl.DateTimeFormat('id-ID', {
      day: '2-digit',
      month: 'long',
      year: 'numeric',
    }).format(date);
    const timeStr = new Intl.DateTimeFormat('id-ID', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }).format(date);
    return `${dateStr}, ${timeStr.replace('.', ':')} WIB`;
  } catch {
    return date.toISOString().slice(0, 16).replace('T', ' ');
  }
}

function formatDateYmd(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function buildReportFilename(patientName, isoDate) {
  const cleanedName = String(patientName ?? '')
    .trim()
    .replace(/\s+/g, '_')
    .replace(/[^a-zA-Z0-9_-]/g, '')
    .replace(/_+/g, '_')
    .replace(/^_|_$/g, '');

  const safeName = cleanedName || 'Pasien';
  const datePart = formatDateYmd(parseExamDate(isoDate));
  return `Laporan_Pneumonia_${safeName}_${datePart}.pdf`;
}

function sanitizeMedicalText(text) {
  return String(text ?? '')
    .replace(/\bCBR\b/gi, 'KNN')
    .replace(/\bskrining\b/gi, 'pemeriksaan awal');
}

/**
 * Menghasilkan objek jsPDF untuk laporan medis hasil deteksi pneumonia.
 * Dipisahkan agar mudah diuji dan digunakan kembali.
 */
export function createDiagnosisReportPdf(examination, kValue = DEFAULT_K) {
  if (!examination) {
    throw new Error('Data pemeriksaan tidak tersedia untuk diekspor ke PDF.');
  }

  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
    compress: true,
  });

  const pageWidth = doc.internal.pageSize.getWidth(); // 210mm
  const pageHeight = doc.internal.pageSize.getHeight(); // 297mm
  const marginX = 15;
  const contentWidth = pageWidth - marginX * 2; // 180mm
  const bottomLimit = pageHeight - 12.5;

  let y = 12.5;

  const ensureSpace = (neededHeight) => {
    if (y + neededHeight > bottomLimit) {
      doc.addPage();
      y = 16;
    }
  };

  // Ekstraksi data pemeriksaan
  const explanation = examination.explanation_json || {};
  const neighbors = Array.isArray(examination.neighbors_json) ? examination.neighbors_json : [];
  const parsedNumeric = explanation.parsedNumeric || {};

  const isPositive =
    typeof explanation.isPositive === 'boolean'
      ? explanation.isPositive
      : Number(examination.diagnosis_code) === 1;

  const k = explanation.k || kValue || DEFAULT_K;
  const statusLabel =
    examination.status_diagnosis ||
    (isPositive ? 'POSITIF PNEUMONIA' : 'NEGATIF (TIDAK PNEUMONIA)');
  const confidencePct = Number(examination.confidence_pct ?? 0);
  const topSimilarityPct = Number(examination.top_similarity_pct ?? 0);

  const patientName = String(examination.nama_pasien ?? '').trim() || '-';
  const genderLabel = VALUE_LABELS_ID.Gender?.[examination.gender] || '-';
  const ageVal = parsedNumeric?.Age?.value ?? examination.age;
  const tempVal = parsedNumeric?.Temperature?.value ?? examination.temperature;
  const spo2Val = parsedNumeric?.Oxygen_saturation?.value ?? examination.oxygen_saturation;

  const ageDisplay = Number.isFinite(Number(ageVal)) ? `${Math.round(Number(ageVal))} Tahun` : '-';
  const tempDisplay = Number.isFinite(Number(tempVal))
    ? `${formatIdDecimal(tempVal, 1)} °C`
    : '-';
  const spo2Display = Number.isFinite(Number(spo2Val)) ? `${Math.round(Number(spo2Val))}%` : '-';

  const voting = explanation.voting || {};
  const totalVoteWeight = (voting.weightYes || 0) + (voting.weightNo || 0);
  const posVotePct =
    totalVoteWeight > 0
      ? (voting.weightYes / totalVoteWeight) * 100
      : ((voting.positiveCount || 0) / k) * 100;
  const negVotePct = Math.max(0, 100 - posVotePct);

  const topCaseCode = neighbors?.[0]?.caseCode || 'K-001';
  const top3Features = Array.isArray(explanation.top3Features) ? explanation.top3Features : [];
  const faktorPneumonia = Array.isArray(explanation.faktorPneumonia)
    ? explanation.faktorPneumonia.map(sanitizeMedicalText)
    : [];
  const faktorNormal = Array.isArray(explanation.faktorNormal)
    ? explanation.faktorNormal.map(sanitizeMedicalText)
    : [];
  const alasanAnalisis = sanitizeMedicalText(explanation.alasanCbr || '');

  const examDate = parseExamDate(examination.created_at);
  const formattedDateTime = formatDateTimeId(examDate);

  // =========================================================================
  // 1. HEADER LAPORAN
  // =========================================================================
  doc.setFillColor(...COLORS.sage);
  doc.rect(0, 0, pageWidth, 3.5, 'F');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(15.5);
  doc.setTextColor(...COLORS.textMain);
  doc.text('Laporan Hasil Deteksi Pneumonia', marginX, y);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(...COLORS.textMuted);
  doc.text('Tanggal & Waktu Pemeriksaan', pageWidth - marginX, y - 2.5, { align: 'right' });

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.setTextColor(...COLORS.textMain);
  doc.text(formattedDateTime, pageWidth - marginX, y + 2, { align: 'right' });

  y += 5;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(...COLORS.sage);
  doc.text(`Metode: K-Nearest Neighbors (KNN, K = ${k})`, marginX, y);

  y += 3.2;
  doc.setDrawColor(...COLORS.border);
  doc.setLineWidth(0.4);
  doc.line(marginX, y, pageWidth - marginX, y);
  y += 4;

  // =========================================================================
  // 2. RINGKASAN PASIEN
  // =========================================================================
  const summaryBoxH = 18;
  doc.setFillColor(...COLORS.surfaceCream);
  doc.setDrawColor(...COLORS.border);
  doc.setLineWidth(0.35);
  doc.roundedRect(marginX, y, contentWidth, summaryBoxH, 2.5, 2.5, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.8);
  doc.setTextColor(...COLORS.sage);
  doc.text('RINGKASAN DATA PASIEN', marginX + 4, y + 4.8);

  const patientCols = [
    { label: 'Nama Pasien', value: patientName, width: 54 },
    { label: 'Jenis Kelamin', value: genderLabel, width: 32 },
    { label: 'Usia', value: ageDisplay, width: 26 },
    { label: 'Suhu Tubuh', value: tempDisplay, width: 30 },
    { label: 'Saturasi Oksigen (SpO2)', value: spo2Display, width: 36 },
  ];

  let colX = marginX + 4;
  const labelY = y + 9.6;
  const valY = y + 14.5;

  for (const col of patientCols) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(...COLORS.textMuted);
    doc.text(col.label, colX, labelY);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.setTextColor(...COLORS.textMain);
    const maxW = col.width - 3;
    const fittedVal = doc.splitTextToSize(col.value, maxW)[0] || '-';
    doc.text(fittedVal, colX, valY);
    colX += col.width;
  }

  y += summaryBoxH + 4;

  // =========================================================================
  // 3. BLOK STATUS DIAGNOSIS
  // =========================================================================
  const statusAccent = isPositive ? COLORS.red : COLORS.sageDark;
  const statusFill = isPositive ? COLORS.redSoft : COLORS.sageSoft;
  const statusBorder = isPositive ? COLORS.redBorder : COLORS.sageBorder;

  const statusDescText = isPositive
    ? 'Gejala yang dialami memiliki kemiripan tinggi dengan mayoritas data pasien Positif Pneumonia. Sebaiknya segera periksakan diri ke dokter untuk penanganan lebih lanjut.'
    : 'Gejala yang dialami lebih mendekati data pasien Negatif (bukan pneumonia). Tetap pantau kondisi tubuh dan segera konsultasikan ke dokter jika keluhan bertambah berat.';

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.6);
  const statusDescLines = doc.splitTextToSize(statusDescText, contentWidth - 10);
  const statusCardH = 34 + statusDescLines.length * 3.8;

  doc.setFillColor(...statusFill);
  doc.setDrawColor(...statusBorder);
  doc.setLineWidth(0.4);
  doc.roundedRect(marginX, y, contentWidth, statusCardH, 3, 3, 'FD');

  // Strip vertikal aksen di kiri
  doc.setFillColor(...statusAccent);
  doc.roundedRect(marginX, y, 2.2, statusCardH, 1, 1, 'F');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.6);
  doc.setTextColor(...statusAccent);
  doc.text('STATUS DIAGNOSIS', marginX + 6, y + 5.4);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14.5);
  doc.setTextColor(...statusAccent);
  doc.text(statusLabel, marginX + 6, y + 11.4);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.6);
  doc.setTextColor(...COLORS.textMain);
  doc.text(statusDescLines, marginX + 6, y + 16);

  // Dua kotak metrik: Tingkat Keyakinan & Kemiripan Tertinggi
  const metricGap = 4;
  const metricY = y + 17.2 + statusDescLines.length * 3.8;
  const metricW = (contentWidth - 10 - metricGap) / 2;
  const metricH = 13.5;

  const metrics = [
    {
      title: 'Tingkat Keyakinan',
      pct: confidencePct,
      barColor: isPositive ? COLORS.red : COLORS.sageDark,
      valueColor: isPositive ? COLORS.red : COLORS.sageDark,
    },
    {
      title: 'Kemiripan Tertinggi',
      pct: topSimilarityPct,
      barColor: isPositive ? COLORS.terracotta : COLORS.sage,
      valueColor: COLORS.textMain,
    },
  ];

  metrics.forEach((m, idx) => {
    const mx = marginX + 6 + idx * (metricW + metricGap);
    doc.setFillColor(...COLORS.white);
    doc.setDrawColor(...statusBorder);
    doc.setLineWidth(0.3);
    doc.roundedRect(mx, metricY, metricW, metricH, 2, 2, 'FD');

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(...COLORS.textMuted);
    doc.text(m.title, mx + 3.5, metricY + 5.2);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10.5);
    doc.setTextColor(...m.valueColor);
    doc.text(`${formatIdDecimal(m.pct, 1)}%`, mx + metricW - 3.5, metricY + 5.5, {
      align: 'right',
    });

    // Progress bar track
    const barX = mx + 3.5;
    const barY = metricY + 8.6;
    const barW = metricW - 7;
    const barH = 2.2;
    doc.setFillColor(...COLORS.surfaceWarm);
    doc.roundedRect(barX, barY, barW, barH, 1.2, 1.2, 'F');

    const clampedPct = Math.min(100, Math.max(0, m.pct));
    if (clampedPct > 0) {
      doc.setFillColor(...m.barColor);
      doc.roundedRect(barX, barY, Math.max(2, (barW * clampedPct) / 100), barH, 1.2, 1.2, 'F');
    }
  });

  y += statusCardH + 5;

  // =========================================================================
  // 4. HASIL ANALISIS
  // =========================================================================
  ensureSpace(42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(...COLORS.textMain);
  doc.text('Hasil Analisis', marginX, y);

  y += 1.8;
  doc.setDrawColor(...COLORS.border);
  doc.setLineWidth(0.35);
  doc.line(marginX, y, pageWidth - marginX, y);
  y += 4.5;

  // 4a. Perbandingan K Data Pasien Terdekat
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(...COLORS.textMain);
  doc.text(`Perbandingan ${k} Data Pasien Terdekat (KNN)`, marginX, y);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(...COLORS.textMuted);
  doc.text(
    `Positif ${formatIdDecimal(posVotePct, 1)}% vs Negatif ${formatIdDecimal(negVotePct, 1)}%`,
    pageWidth - marginX,
    y,
    { align: 'right' }
  );

  y += 2.5;
  const voteBarH = 3.2;
  doc.setFillColor(...COLORS.surfaceWarm);
  doc.roundedRect(marginX, y, contentWidth, voteBarH, 1.5, 1.5, 'F');

  const posBarW = (contentWidth * Math.min(100, Math.max(0, posVotePct))) / 100;
  const negBarW = contentWidth - posBarW;
  if (posBarW > 0) {
    doc.setFillColor(...COLORS.red);
    doc.rect(marginX, y, posBarW, voteBarH, 'F');
  }
  if (negBarW > 0) {
    doc.setFillColor(...COLORS.sageDark);
    doc.rect(marginX + posBarW, y, negBarW, voteBarH, 'F');
  }

  y += voteBarH + 4;
  if (alasanAnalisis) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(...COLORS.textMuted);
    const alasanLines = doc.splitTextToSize(alasanAnalisis, contentWidth);
    doc.text(alasanLines, marginX, y);
    y += alasanLines.length * 3.7 + 2.5;
  }

  // 4b. 3 Gejala Paling Menentukan
  if (top3Features.length > 0) {
    ensureSpace(10 + top3Features.length * 11);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.2);
    doc.setTextColor(...COLORS.textMain);
    doc.text('3 Gejala Paling Menentukan', marginX, y);
    y += 3;

    top3Features.forEach((feat, idx) => {
      const rowH = 9.5;
      ensureSpace(rowH + 1.8);

      doc.setFillColor(...COLORS.surfaceWarm);
      doc.setDrawColor(...COLORS.border);
      doc.setLineWidth(0.25);
      doc.roundedRect(marginX, y, contentWidth, rowH, 2, 2, 'FD');

      // Badge nomor
      doc.setFillColor(...COLORS.terracottaSoft);
      doc.setDrawColor(...COLORS.terracottaBorder);
      doc.circle(marginX + 5.2, y + rowH / 2, 2.8, 'FD');

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(7.8);
      doc.setTextColor(...COLORS.terracottaText);
      doc.text(String(idx + 1), marginX + 5.2, y + rowH / 2 + 0.9, { align: 'center' });

      // Nama gejala & nilai
      const patientVal = formatPatientFeatureValue(feat.key, examination, parsedNumeric);
      const topCaseVal = String(feat.topCaseValue ?? '-').replace('.', ',');

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8.5);
      doc.setTextColor(...COLORS.textMain);
      doc.text(String(feat.label || feat.key), marginX + 10.5, y + 4.1);

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.6);
      doc.setTextColor(...COLORS.textMuted);
      doc.text(
        `Pasien: ${patientVal}  |  Data pembanding ${topCaseCode}: ${topCaseVal}`,
        marginX + 10.5,
        y + 7.8
      );

      // Badge pengaruh
      const contribText = `Pengaruh ${formatIdDecimal(feat.contributionScore, 1)}%`;
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(7.6);
      const badgeW = doc.getTextWidth(contribText) + 5.5;
      const badgeX = pageWidth - marginX - badgeW - 2.8;
      doc.setFillColor(...COLORS.terracottaSoft);
      doc.setDrawColor(...COLORS.terracottaBorder);
      doc.roundedRect(badgeX, y + 2.1, badgeW, 5.2, 2.4, 2.4, 'FD');
      doc.setTextColor(...COLORS.terracottaText);
      doc.text(contribText, badgeX + badgeW / 2, y + 5.6, { align: 'center' });

      y += rowH + 1.6;
    });

    y += 1.8;
  }

  // 4c. Dua kolom: Gejala yang Mengarah ke Pneumonia & Kondisi yang Masih Normal
  const colGap = 6;
  const halfW = (contentWidth - colGap) / 2;
  const leftX = marginX;
  const rightX = marginX + halfW + colGap;

  const leftItems =
    faktorPneumonia.length > 0
      ? faktorPneumonia
      : ['Tidak ada gejala utama yang mengarah ke pneumonia dari data yang dimasukkan.'];
  const rightItems =
    faktorNormal.length > 0
      ? faktorNormal
      : ['Sebagian besar gejala yang dimasukkan berada di luar kondisi normal.'];

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.4);
  const leftWrapped = leftItems.map((item) =>
    doc.splitTextToSize(faktorPneumonia.length > 0 ? `•  ${item}` : item, halfW - 2)
  );
  const rightWrapped = rightItems.map((item) =>
    doc.splitTextToSize(faktorNormal.length > 0 ? `•  ${item}` : item, halfW - 2)
  );

  const calcListHeight = (wrappedList) =>
    wrappedList.reduce((acc, lines) => acc + lines.length * 3.8 + 1.2, 0);
  const factorsBlockH = 8 + Math.max(calcListHeight(leftWrapped), calcListHeight(rightWrapped));

  ensureSpace(factorsBlockH + 4);

  // Header kiri
  doc.setFillColor(...COLORS.terracotta);
  doc.circle(leftX + 1.5, y - 1, 1.3, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.2);
  doc.setTextColor(...COLORS.textMain);
  doc.text('Gejala yang Mengarah ke Pneumonia', leftX + 4.5, y);

  // Header kanan
  doc.setFillColor(...COLORS.sage);
  doc.circle(rightX + 1.5, y - 1, 1.3, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.2);
  doc.setTextColor(...COLORS.textMain);
  doc.text('Kondisi yang Masih Normal', rightX + 4.5, y);

  y += 4.5;
  let leftY = y;
  let rightY = y;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.4);
  doc.setTextColor(...COLORS.textMuted);

  leftWrapped.forEach((lines) => {
    doc.text(lines, leftX + 1, leftY);
    leftY += lines.length * 3.8 + 1.2;
  });

  rightWrapped.forEach((lines) => {
    doc.text(lines, rightX + 1, rightY);
    rightY += lines.length * 3.8 + 1.2;
  });

  y = Math.max(leftY, rightY) + 4;

  // =========================================================================
  // 5. TABEL 5 DATA PASIEN PALING MIRIP (jspdf-autotable)
  // =========================================================================
  ensureSpace(46);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11.5);
  doc.setTextColor(...COLORS.textMain);
  doc.text(`${k} Data Pasien Paling Mirip (KNN, K = ${k})`, marginX, y);

  y += 4;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.3);
  doc.setTextColor(...COLORS.textMuted);
  doc.text(
    `Rekam medis pasien yang paling mendekati gejala pasien berdasarkan metode K-Nearest Neighbors (K = ${k}).`,
    marginX,
    y
  );
  y += 3;

  const tableRows = neighbors.map((nb, index) => {
    const nbPos = Number(nb.label) === 1;
    const tempFormatted = String(nb.summary?.Temperature ?? '-').replace('.', ',');
    const summaryStr = `Usia ${nb.summary?.Age ?? '-'} | Suhu ${tempFormatted} | SpO2 ${
      nb.summary?.Oxygen_saturation ?? '-'
    }`;
    return [
      String(nb.rank ?? index + 1),
      String(nb.caseCode ?? '-'),
      summaryStr,
      `${formatIdDecimal(nb.similarity, 1)}%`,
      nbPos ? 'Positif Pneumonia' : 'Negatif',
    ];
  });

  autoTable(doc, {
    startY: y,
    margin: { left: marginX, right: marginX },
    head: [['#', 'ID Data', 'Data Pasien', 'Kemiripan', 'Hasil']],
    body: tableRows,
    theme: 'grid',
    styles: {
      font: 'helvetica',
      fontSize: 8.2,
      cellPadding: { top: 2.1, right: 2.8, bottom: 2.1, left: 2.8 },
      textColor: COLORS.textMain,
      lineColor: COLORS.border,
      lineWidth: 0.25,
      valign: 'middle',
    },
    headStyles: {
      fillColor: COLORS.sage,
      textColor: COLORS.white,
      fontStyle: 'bold',
      fontSize: 8.3,
      halign: 'left',
    },
    alternateRowStyles: {
      fillColor: COLORS.surfaceCream,
    },
    columnStyles: {
      0: { cellWidth: 10, halign: 'center', textColor: COLORS.textMuted },
      1: { cellWidth: 22, fontStyle: 'bold' },
      2: { cellWidth: 84, textColor: COLORS.textMuted },
      3: { cellWidth: 26, halign: 'right', fontStyle: 'bold' },
      4: { cellWidth: 38, halign: 'right', fontStyle: 'bold' },
    },
    didParseCell(data) {
      if (data.section === 'head' && (data.column.index === 3 || data.column.index === 4)) {
        data.cell.styles.halign = 'right';
      }
      if (data.section === 'head' && data.column.index === 0) {
        data.cell.styles.halign = 'center';
      }
      if (data.section === 'body' && data.column.index === 4) {
        const text = String(data.cell.raw || '');
        if (text.toLowerCase().includes('positif')) {
          data.cell.styles.textColor = COLORS.red;
        } else {
          data.cell.styles.textColor = COLORS.sageDark;
        }
      }
    },
  });

  y = (doc.lastAutoTable?.finalY ?? y + 34) + 4.5;

  // =========================================================================
  // 6. FOOTER CATATAN PENTING (DISCLAIMER MEDIS)
  // =========================================================================
  const disclaimerText =
    'Catatan Penting: Hasil analisis ini hanya sebagai pemeriksaan awal berdasarkan gejala dan metode K-Nearest Neighbors (KNN), bukan pengganti diagnosis dokter. Jika keluhan terasa berat, segera periksakan diri ke dokter atau fasilitas kesehatan terdekat.';

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  const disclaimerLines = doc.splitTextToSize(disclaimerText, contentWidth - 8);
  const disclaimerH = disclaimerLines.length * 3.6 + 5;

  ensureSpace(disclaimerH + 2);

  doc.setFillColor(...COLORS.surfaceWarm);
  doc.setDrawColor(...COLORS.border);
  doc.setLineWidth(0.3);
  doc.roundedRect(marginX, y, contentWidth, disclaimerH, 2.5, 2.5, 'FD');

  doc.setFillColor(...COLORS.sage);
  doc.roundedRect(marginX, y, 1.8, disclaimerH, 0.9, 0.9, 'F');

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(...COLORS.textMuted);
  doc.text(disclaimerLines, marginX + 5, y + 4.8);

  // Nomor halaman pada setiap halaman
  const pageCount = doc.getNumberOfPages();
  for (let i = 1; i <= pageCount; i += 1) {
    doc.setPage(i);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(...COLORS.textMuted);
    doc.text(
      `Laporan Deteksi Pneumonia (KNN)  •  Halaman ${i} dari ${pageCount}`,
      pageWidth / 2,
      pageHeight - 6.5,
      { align: 'center' }
    );
  }

  return doc;
}

/**
 * Membuat dan langsung mengunduh file PDF laporan hasil deteksi pneumonia.
 */
export function exportDiagnosisToPdf(examination, kValue = DEFAULT_K) {
  const doc = createDiagnosisReportPdf(examination, kValue);
  const filename = buildReportFilename(examination?.nama_pasien, examination?.created_at);
  doc.save(filename);
  return filename;
}
