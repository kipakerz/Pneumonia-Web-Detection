import React from 'react';
import { ClipboardList, FileDown, History, Plus, ShieldAlert } from 'lucide-react';
import { DEFAULT_K, VALUE_LABELS_ID } from '../constants/screening';
import { exportDiagnosisToPdf } from '../utils/exportPdf';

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

export default function ResultPanel({
  examination,
  kValue = DEFAULT_K,
  onNewExamination,
  onGoToForm,
  onGoToHistory,
  onNavigate,
}) {
  // Empty State (belum ada analisis)
  if (!examination) {
    return (
      <div className="flex flex-col gap-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <nav
            aria-label="Breadcrumb"
            className="flex items-center gap-2 text-[14px] font-medium leading-[20px] text-[#526058]"
          >
            <button
              type="button"
              onClick={() => onNavigate('dashboard')}
              className="transition-colors hover:text-[#1C2B24]"
            >
              Beranda
            </button>
            <span aria-hidden="true">›</span>
            <button
              type="button"
              onClick={onGoToForm}
              className="transition-colors hover:text-[#1C2B24]"
            >
              Periksa
            </button>
            <span aria-hidden="true">›</span>
            <span className="font-semibold text-[#1C2B24]">Hasil</span>
          </nav>

          <button
            type="button"
            onClick={onGoToHistory}
            className="inline-flex h-10 items-center justify-center gap-2 rounded-full border border-[#E6DFD3] bg-white px-4 text-[14px] font-medium leading-[20px] text-[#1C2B24] transition-colors duration-150 hover:bg-[#F4EFE6]"
          >
            <History className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
            <span>Lihat Riwayat</span>
          </button>
        </div>

        <section className="flex flex-col items-center gap-4 rounded-[20px] border border-[#E6DFD3] bg-white p-8 text-center shadow-[0_4px_20px_rgba(28,43,36,0.04)] sm:p-12">
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl border border-[#E6DFD3] bg-[#F4EFE6] text-[#2F5D4B]">
            <ClipboardList className="h-7 w-7" strokeWidth={1.75} aria-hidden="true" />
          </div>
          <h1 className="font-headline text-[24px] font-semibold leading-[30px] tracking-[-0.02em] text-[#1C2B24]">
            Belum Ada Hasil Analisis
          </h1>
          <p className="max-w-md text-[15px] font-normal leading-[24px] text-[#526058]">
            Silakan lengkapi data tanda vital dan gejala pasien terlebih dahulu untuk melihat hasil
            analisis pneumonia dengan metode K-Nearest Neighbors (K = {kValue}).
          </p>
          <div className="pt-2">
            <button
              type="button"
              onClick={onGoToForm}
              className="inline-flex h-12 items-center justify-center gap-2 rounded-full bg-[#2F5D4B] px-8 text-[15px] font-semibold leading-[21px] text-white transition-colors duration-150 hover:bg-[#234739]"
            >
              <span>Mulai Pemeriksaan →</span>
            </button>
          </div>
        </section>
      </div>
    );
  }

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

  const patientName = String(examination.nama_pasien ?? '').trim();
  const genderLabel = VALUE_LABELS_ID.Gender?.[examination.gender] || 'Pasien';
  const ageVal = parsedNumeric?.Age?.value ?? examination.age;
  const tempVal = parsedNumeric?.Temperature?.value ?? examination.temperature;
  const spo2Val = parsedNumeric?.Oxygen_saturation?.value ?? examination.oxygen_saturation;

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
    ? explanation.faktorPneumonia
    : [];
  const faktorNormal = Array.isArray(explanation.faktorNormal) ? explanation.faktorNormal : [];
  const alasanCbr = explanation.alasanCbr || '';

  return (
    <div className="flex flex-col gap-6">
      {/* Breadcrumb Row */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <nav
          aria-label="Breadcrumb"
          className="flex items-center gap-2 text-[14px] font-medium leading-[20px] text-[#526058]"
        >
          <button
            type="button"
            onClick={() => onNavigate('dashboard')}
            className="transition-colors hover:text-[#1C2B24]"
          >
            Beranda
          </button>
          <span aria-hidden="true">›</span>
          <button
            type="button"
            onClick={onGoToForm}
            className="transition-colors hover:text-[#1C2B24]"
          >
            Periksa
          </button>
          <span aria-hidden="true">›</span>
          <span className="font-semibold text-[#1C2B24]">Hasil</span>
        </nav>
      </div>

      {/* Verdict Hero Card (Positive / Negative State) */}
      <section
        className={[
          'flex flex-col gap-6 rounded-[20px] border p-6 sm:p-8',
          isPositive
            ? 'border-[#F3C4C0] bg-[#FDF1F0]'
            : 'border-[#BDD8C9] bg-[#EAF3EE]',
        ].join(' ')}
      >
        <div className="flex flex-col gap-1">
          <span
            className={[
              'text-[14px] font-medium leading-[20px] tabular-nums',
              isPositive ? 'text-[#A62626]' : 'text-[#245340]',
            ].join(' ')}
          >
            {patientName ? (
              <strong className="font-semibold">{patientName}</strong>
            ) : (
              'Hasil Analisis Awal'
            )}{' '}
            · {genderLabel}, {Number.isFinite(Number(ageVal)) ? Math.round(Number(ageVal)) : '-'}{' '}
            Tahun · Suhu {formatIdDecimal(tempVal, 1)} °C · SpO2{' '}
            {Number.isFinite(Number(spo2Val)) ? `${Math.round(Number(spo2Val))}%` : '-'}
          </span>

          <h1
            className={[
              'font-display text-[32px] font-semibold leading-[38px] tracking-[-0.02em] md:text-[40px] md:leading-[46px]',
              isPositive ? 'text-[#A62626]' : 'text-[#245340]',
            ].join(' ')}
          >
            {statusLabel}
          </h1>

          <p className="max-w-prose text-[15px] font-normal leading-[24px] text-[#1C2B24]">
            {isPositive
              ? 'Gejala yang dialami memiliki kemiripan tinggi dengan mayoritas data pasien Positif Pneumonia. Sebaiknya segera periksakan diri ke dokter untuk penanganan lebih lanjut.'
              : 'Gejala yang dialami lebih mendekati data pasien Negatif (bukan pneumonia). Tetap pantau kondisi tubuh dan segera konsultasikan ke dokter jika keluhan bertambah berat.'}
          </p>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div
            className={[
              'flex flex-col gap-2 rounded-2xl border bg-white p-6',
              isPositive ? 'border-[#F3C4C0]' : 'border-[#BDD8C9]',
            ].join(' ')}
          >
            <div className="flex items-baseline justify-between gap-2">
              <span className="text-[14px] font-medium leading-[20px] text-[#526058]">
                Tingkat Keyakinan
              </span>
              <span
                className={[
                  'font-headline text-[24px] font-semibold leading-[30px] tracking-[-0.02em] tabular-nums',
                  isPositive ? 'text-[#A62626]' : 'text-[#245340]',
                ].join(' ')}
              >
                {formatIdDecimal(confidencePct, 1)}%
              </span>
            </div>
            <div className="h-3 w-full overflow-hidden rounded-full bg-[#F4EFE6]">
              <div
                className={[
                  'h-full rounded-full transition-all duration-300',
                  isPositive ? 'bg-[#A62626]' : 'bg-[#245340]',
                ].join(' ')}
                style={{ width: `${Math.min(100, Math.max(0, confidencePct))}%` }}
              />
            </div>
          </div>

          <div
            className={[
              'flex flex-col gap-2 rounded-2xl border bg-white p-6',
              isPositive ? 'border-[#F3C4C0]' : 'border-[#BDD8C9]',
            ].join(' ')}
          >
            <div className="flex items-baseline justify-between gap-2">
              <span className="text-[14px] font-medium leading-[20px] text-[#526058]">
                Kemiripan Tertinggi
              </span>
              <span className="font-headline text-[24px] font-semibold leading-[30px] tracking-[-0.02em] text-[#1C2B24] tabular-nums">
                {formatIdDecimal(topSimilarityPct, 1)}%
              </span>
            </div>
            <div className="h-3 w-full overflow-hidden rounded-full bg-[#F4EFE6]">
              <div
                className={[
                  'h-full rounded-full transition-all duration-300',
                  isPositive ? 'bg-[#D95D39]' : 'bg-[#2F5D4B]',
                ].join(' ')}
                style={{ width: `${Math.min(100, Math.max(0, topSimilarityPct))}%` }}
              />
            </div>
          </div>
        </div>
      </section>

      {/* "Hasil Analisis" Editorial Breakdown Card */}
      <section className="flex flex-col gap-8 rounded-[20px] border border-[#E6DFD3] bg-white p-6 shadow-[0_4px_20px_rgba(28,43,36,0.04)] sm:p-8">
        <header className="border-b border-[#E6DFD3] pb-4">
          <h2 className="font-headline text-[24px] font-semibold leading-[30px] tracking-[-0.02em] text-[#1C2B24]">
            Hasil Analisis
          </h2>
          <p className="mt-1 text-[14px] font-medium leading-[20px] text-[#526058]">
            Ringkasan perbandingan dengan {k} data pasien paling mirip beserta gejala yang paling
            berpengaruh.
          </p>
        </header>

        {/* Perbandingan 5 Data Pasien Terdekat (KNN) */}
        <div className="flex flex-col gap-2.5">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h3 className="text-[18px] font-semibold leading-[25px] text-[#1C2B24]">
              Perbandingan {k} Data Pasien Terdekat (KNN)
            </h3>
            <span className="text-[14px] font-medium leading-[20px] text-[#526058] tabular-nums">
              Positif {formatIdDecimal(posVotePct, 1)}% vs Negatif {formatIdDecimal(negVotePct, 1)}%
            </span>
          </div>

          <div className="flex h-4 w-full overflow-hidden rounded-full bg-[#F4EFE6]">
            {posVotePct > 0 && (
              <div
                className="h-full bg-[#A62626]"
                style={{ width: `${posVotePct}%` }}
                title={`Bobot Positif: ${formatIdDecimal(posVotePct, 1)}%`}
              />
            )}
            {negVotePct > 0 && (
              <div
                className="h-full bg-[#245340]"
                style={{ width: `${negVotePct}%` }}
                title={`Bobot Negatif: ${formatIdDecimal(negVotePct, 1)}%`}
              />
            )}
          </div>

          <p className="text-[15px] font-normal leading-[24px] text-[#526058] text-pretty">
            {alasanCbr}
          </p>
        </div>

        {/* 3 Gejala Paling Menentukan */}
        <div className="flex flex-col gap-4">
          <h3 className="text-[18px] font-semibold leading-[25px] text-[#1C2B24]">
            3 Gejala Paling Menentukan
          </h3>

          <div className="flex flex-col gap-2.5">
            {top3Features.map((feat, idx) => {
              const patientVal = formatPatientFeatureValue(feat.key, examination, parsedNumeric);
              const topCaseVal = String(feat.topCaseValue ?? '-').replace('.', ',');
              return (
                <div
                  key={feat.key}
                  className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#E6DFD3] bg-[#F4EFE6] p-4"
                >
                  <div className="flex items-center gap-4">
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-[#F5CFC2] bg-[#FDF0EB] text-[14px] font-semibold leading-[20px] text-[#9E3B1E] tabular-nums">
                      {idx + 1}
                    </span>
                    <div>
                      <p className="text-[15px] font-semibold leading-[21px] text-[#1C2B24]">
                        {feat.label}
                      </p>
                      <p className="text-[14px] font-medium leading-[20px] text-[#526058] tabular-nums">
                        Pasien: {patientVal} · Data pembanding {topCaseCode}: {topCaseVal}
                      </p>
                    </div>
                  </div>
                  <span className="rounded-full border border-[#F5CFC2] bg-[#FDF0EB] px-3 py-1 text-[13px] font-medium leading-[18px] text-[#9E3B1E] tabular-nums">
                    Pengaruh {formatIdDecimal(feat.contributionScore, 1)}%
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Faktor Klinis Pasien (Balanced 2-Column Grid) */}
        <div className="grid grid-cols-1 gap-6 border-t border-[#E6DFD3] pt-6 md:grid-cols-2">
          <div className="flex flex-col gap-2.5">
            <div className="flex items-center gap-2">
              <span className="h-3 w-3 shrink-0 rounded-full bg-[#D95D39]" aria-hidden="true" />
              <h3 className="text-[18px] font-semibold leading-[25px] text-[#1C2B24]">
                Gejala yang Mengarah ke Pneumonia
              </h3>
            </div>
            {faktorPneumonia.length > 0 ? (
              <ul className="flex list-disc flex-col gap-1.5 pl-5 text-[15px] font-normal leading-[24px] text-[#526058]">
                {faktorPneumonia.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            ) : (
              <p className="text-[15px] font-normal leading-[24px] text-[#526058]">
                Tidak ada gejala utama yang mengarah ke pneumonia dari data yang dimasukkan.
              </p>
            )}
          </div>

          <div className="flex flex-col gap-2.5">
            <div className="flex items-center gap-2">
              <span className="h-3 w-3 shrink-0 rounded-full bg-[#2F5D4B]" aria-hidden="true" />
              <h3 className="text-[18px] font-semibold leading-[25px] text-[#1C2B24]">
                Kondisi yang Masih Normal
              </h3>
            </div>
            {faktorNormal.length > 0 ? (
              <ul className="flex list-disc flex-col gap-1.5 pl-5 text-[15px] font-normal leading-[24px] text-[#526058]">
                {faktorNormal.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            ) : (
              <p className="text-[15px] font-normal leading-[24px] text-[#526058]">
                Sebagian besar gejala yang dimasukkan berada di luar kondisi normal.
              </p>
            )}
          </div>
        </div>

        {/* Unduh PDF Footer */}
        <div className="flex flex-wrap items-center justify-between gap-4 border-t border-[#E6DFD3] pt-5">
          <p className="text-[14px] font-normal leading-[20px] text-[#526058]">
            Simpan laporan lengkap hasil pemeriksaan ini dalam format PDF.
          </p>
          <button
            type="button"
            onClick={() => exportDiagnosisToPdf(examination, k)}
            className="inline-flex h-10 shrink-0 items-center justify-center gap-2 rounded-full bg-[#2F5D4B] px-5 text-[14px] font-medium leading-[20px] text-white transition-colors duration-150 hover:bg-[#234739]"
          >
            <FileDown className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
            <span>Unduh PDF</span>
          </button>
        </div>
      </section>

      {/* 5 Data Pasien Paling Mirip (KNN, K = 5) */}
      <section className="flex flex-col gap-4 rounded-[20px] border border-[#E6DFD3] bg-white p-6 shadow-[0_4px_20px_rgba(28,43,36,0.04)] sm:p-8">
        <header>
          <h2 className="font-headline text-[24px] font-semibold leading-[30px] tracking-[-0.02em] text-[#1C2B24]">
            {k} Data Pasien Paling Mirip (KNN, K = {k})
          </h2>
          <p className="mt-1 text-[14px] font-medium leading-[20px] text-[#526058]">
            Rekam medis pasien yang paling mendekati gejala Anda berdasarkan metode K-Nearest
            Neighbors (K = {k}).
          </p>
        </header>

        <div className="w-full overflow-x-auto rounded-2xl border border-[#E6DFD3]">
          <table className="w-full border-collapse text-left">
            <thead className="border-b border-[#E6DFD3] bg-[#F4EFE6]">
              <tr>
                <th
                  scope="col"
                  className="px-4 py-3 text-[14px] font-medium leading-[20px] text-[#526058]"
                >
                  #
                </th>
                <th
                  scope="col"
                  className="px-4 py-3 text-[14px] font-medium leading-[20px] text-[#526058]"
                >
                  ID Data
                </th>
                <th
                  scope="col"
                  className="px-4 py-3 text-[14px] font-medium leading-[20px] text-[#526058]"
                >
                  Data Pasien
                </th>
                <th
                  scope="col"
                  className="px-4 py-3 text-right text-[14px] font-medium leading-[20px] text-[#526058]"
                >
                  Kemiripan
                </th>
                <th
                  scope="col"
                  className="px-4 py-3 text-right text-[14px] font-medium leading-[20px] text-[#526058]"
                >
                  Hasil
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E6DFD3] text-[15px] font-normal leading-[24px]">
              {neighbors.map((nb) => {
                const nbPos = Number(nb.label) === 1;
                const tempFormatted = String(nb.summary?.Temperature ?? '-').replace('.', ',');
                return (
                  <tr key={nb.caseCode}>
                    <td className="px-4 py-3.5 text-[#526058] tabular-nums">{nb.rank}</td>
                    <td className="px-4 py-3.5 font-semibold text-[#1C2B24] tabular-nums whitespace-nowrap">
                      {nb.caseCode}
                    </td>
                    <td className="px-4 py-3.5 text-[#526058] tabular-nums whitespace-nowrap">
                      Usia {nb.summary?.Age ?? '-'} · Suhu {tempFormatted} · SpO2{' '}
                      {nb.summary?.Oxygen_saturation ?? '-'}
                    </td>
                    <td className="px-4 py-3.5 text-right font-semibold text-[#1C2B24] tabular-nums whitespace-nowrap">
                      {formatIdDecimal(nb.similarity, 1)}%
                    </td>
                    <td className="px-4 py-3.5 text-right whitespace-nowrap">
                      <span
                        className={[
                          'inline-flex items-center rounded-full border px-3 py-1 text-[13px] font-medium leading-[18px]',
                          nbPos
                            ? 'border-[#F3C4C0] bg-[#FDF1F0] text-[#A62626]'
                            : 'border-[#BDD8C9] bg-[#EAF3EE] text-[#245340]',
                        ].join(' ')}
                      >
                        {nbPos ? 'Positif Pneumonia' : 'Negatif'}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* Medical Disclaimer Card */}
      <footer className="flex items-start gap-4 rounded-[20px] border border-[#E6DFD3] bg-[#F4EFE6] p-6">
        <ShieldAlert
          className="mt-0.5 h-5 w-5 shrink-0 text-[#2F5D4B]"
          strokeWidth={1.75}
          aria-hidden="true"
        />
        <p className="text-[14px] font-medium leading-relaxed text-[#526058]">
          <strong className="font-semibold text-[#1C2B24]">Catatan Penting:</strong> Hasil analisis
          ini hanya sebagai pemeriksaan awal berdasarkan gejala dan metode K-Nearest Neighbors
          (KNN), bukan pengganti diagnosis dokter. Jika keluhan terasa berat, segera periksakan diri
          ke dokter atau fasilitas kesehatan terdekat.
        </p>
      </footer>

      {/* Bottom Action Row */}
      <div className="flex flex-wrap items-center justify-end gap-3">
        <button
          type="button"
          onClick={onNewExamination}
          className="inline-flex h-11 items-center justify-center gap-2 rounded-full border border-[#E6DFD3] bg-white px-5 text-[14px] font-medium leading-[20px] text-[#1C2B24] transition-colors duration-150 hover:bg-[#F4EFE6]"
        >
          <Plus className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
          <span>Periksa Lagi</span>
        </button>
        <button
          type="button"
          onClick={onGoToHistory}
          className="inline-flex h-11 items-center justify-center gap-2 rounded-full border border-[#E6DFD3] bg-white px-5 text-[14px] font-medium leading-[20px] text-[#1C2B24] transition-colors duration-150 hover:bg-[#F4EFE6]"
        >
          <History className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
          <span>Lihat Riwayat</span>
        </button>
      </div>
    </div>
  );
}
