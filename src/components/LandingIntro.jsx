import React from 'react';
import {
  BookmarkCheck,
  ClipboardCheck,
  GitMerge,
  Search,
  ShieldAlert,
  Sparkles,
} from 'lucide-react';
import { DEFAULT_K } from '../constants/screening';

export default function LandingIntro({
  totalCases = 710,
  kValue = DEFAULT_K,
  totalExaminations = 0,
  onStartScreening,
}) {
  const clinicalFlowSteps = [
    {
      code: '01 Retrieve',
      icon: Search,
      description: `Mencari ${kValue} data pasien paling mirip (K = ${kValue}) dari ${totalCases} rekam medis berdasarkan 12 gejala dan tanda vital.`,
    },
    {
      code: '02 Reuse',
      icon: GitMerge,
      description: `Membandingkan hasil ${kValue} data pasien terdekat dengan pembobotan kemiripan untuk menentukan prediksi dan tingkat keyakinan.`,
    },
    {
      code: '03 Revise',
      icon: ClipboardCheck,
      description:
        'Menampilkan 3 gejala paling menentukan serta rincian kondisi pasien agar hasil mudah dipahami dan ditinjau kembali.',
    },
    {
      code: '04 Retain',
      icon: BookmarkCheck,
      description:
        'Menyimpan ringkasan hasil pemeriksaan secara otomatis ke database agar riwayat mudah dipantau kembali kapan saja.',
    },
  ];

  return (
    <div className="flex flex-col gap-6">
      {/* Editorial Hero Card (Asymmetric 2-column) */}
      <section className="grid grid-cols-1 items-center gap-8 rounded-[20px] border border-[#E6DFD3] bg-white p-6 shadow-[0_4px_20px_rgba(28,43,36,0.04)] sm:p-8 lg:grid-cols-12">
        <div className="flex flex-col items-start gap-4 lg:col-span-7">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#F5CFC2] bg-[#FDF0EB] px-3.5 py-1.5 text-[13px] font-medium leading-[18px] text-[#9E3B1E]">
            <Sparkles className="h-3.5 w-3.5 text-[#D95D39]" strokeWidth={1.75} aria-hidden="true" />
            Alat Bantu Analisis Medis
          </span>

          <h1 className="font-display text-[32px] font-semibold leading-[38px] tracking-[-0.02em] text-[#1C2B24] text-balance md:text-[40px] md:leading-[46px]">
            Deteksi Dini Pneumonia Berbasis Analisis Gejala
          </h1>

          <p className="max-w-prose text-[16px] font-normal leading-[26px] text-[#526058] text-pretty">
            Analisis 12 gejala klinis dan tanda vital pasien menggunakan metode K-Nearest Neighbors
            (KNN) terhadap {totalCases} data pasien terverifikasi untuk membantu pemeriksaan awal
            secara cepat dan transparan.
          </p>

          <div className="pt-2">
            <button
              type="button"
              onClick={onStartScreening}
              className="inline-flex h-12 items-center justify-center gap-2 rounded-full bg-[#2F5D4B] px-8 text-[15px] font-semibold leading-[21px] text-white transition-colors duration-150 hover:bg-[#234739]"
            >
              <span>Mulai Pemeriksaan →</span>
            </button>
          </div>
        </div>

        <div className="lg:col-span-5">
          <div className="flex flex-col gap-4 rounded-2xl border border-[#E6DFD3] bg-[#F4EFE6] p-6">
            <div className="flex items-center justify-between gap-2 border-b border-[#E6DFD3] pb-4">
              <div>
                <p className="font-headline text-[32px] font-semibold leading-[38px] tracking-[-0.02em] text-[#1C2B24] tabular-nums">
                  {totalCases}
                </p>
                <p className="text-[14px] font-medium leading-[20px] text-[#526058]">
                  Data Referensi
                </p>
              </div>
              <span className="text-right text-[13px] font-medium leading-[18px] text-[#526058]">
                Rekam medis terverifikasi
              </span>
            </div>

            <div className="flex items-center justify-between gap-2 border-b border-[#E6DFD3] pb-4">
              <div>
                <p className="font-headline text-[32px] font-semibold leading-[38px] tracking-[-0.02em] text-[#1C2B24] tabular-nums">
                  K = {kValue}
                </p>
                <p className="text-[14px] font-medium leading-[20px] text-[#526058]">
                  Data Pembanding
                </p>
              </div>
              <span className="text-right text-[13px] font-medium leading-[18px] text-[#526058]">
                Metode KNN berbobot
              </span>
            </div>

            <div className="flex items-center justify-between gap-2">
              <div>
                <p className="font-headline text-[32px] font-semibold leading-[38px] tracking-[-0.02em] text-[#2F5D4B] tabular-nums">
                  {totalExaminations}
                </p>
                <p className="text-[14px] font-medium leading-[20px] text-[#526058]">
                  Riwayat Tersimpan
                </p>
              </div>
              <span className="text-right text-[13px] font-medium leading-[18px] text-[#526058]">
                Tercatat di database
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* Alur Penalaran Klinis (4-Step Horizontal Cards) */}
      <section aria-labelledby="knn-flow-title" className="flex flex-col gap-4">
        <div className="flex flex-wrap items-baseline justify-between gap-4">
          <h2
            id="knn-flow-title"
            className="font-headline text-[24px] font-semibold leading-[30px] tracking-[-0.02em] text-[#1C2B24]"
          >
            Cara Kerja Sistem
          </h2>
          <span className="text-[14px] font-medium leading-[20px] text-[#526058]">
            4 tahap analisis berbasis metode KNN
          </span>
        </div>

        <div className="grid grid-cols-1 items-stretch gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {clinicalFlowSteps.map((step) => {
            const Icon = step.icon;
            return (
              <article
                key={step.code}
                className="flex h-full flex-col gap-2.5 rounded-[20px] border border-[#E6DFD3] bg-white p-6 shadow-[0_4px_20px_rgba(28,43,36,0.04)]"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center rounded-full border border-[#F5CFC2] bg-[#FDF0EB] px-3 py-1 text-[14px] font-semibold leading-[20px] text-[#9E3B1E] tabular-nums">
                    {step.code}
                  </span>
                  <Icon
                    className="h-4 w-4 text-[#526058]"
                    strokeWidth={1.75}
                    aria-hidden="true"
                  />
                </div>
                <p className="text-[15px] font-normal leading-[24px] text-[#526058] text-pretty">
                  {step.description}
                </p>
              </article>
            );
          })}
        </div>
      </section>

      {/* Subtle Medical Disclaimer Footer Bar */}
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
    </div>
  );
}
