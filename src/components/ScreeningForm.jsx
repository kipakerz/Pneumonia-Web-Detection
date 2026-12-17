import React from 'react';
import { AlertCircle, Loader2, RotateCcw, Stethoscope } from 'lucide-react';
import SegmentedControl from './SegmentedControl';

const GENDER_OPTIONS = [
  { value: 'M', label: 'Laki-laki' },
  { value: 'F', label: 'Perempuan' },
];

const COUGH_OPTIONS = [
  { value: 'None', label: 'Tidak Ada' },
  { value: 'Dry', label: 'Kering' },
  { value: 'Wet', label: 'Berdahak' },
  { value: 'Bloody', label: 'Berdarah' },
];

const SEVERITY_OPTIONS = [
  { value: 'None', label: 'Tidak Ada' },
  { value: 'Mild', label: 'Ringan' },
  { value: 'Moderate', label: 'Sedang' },
  { value: 'Severe', label: 'Berat' },
];

const YES_NO_OPTIONS = [
  { value: 'No', label: 'Tidak' },
  { value: 'Yes', label: 'Ya' },
];

const SPUTUM_OPTIONS = [
  { value: 'None', label: 'Tidak Ada' },
  { value: 'Clear', label: 'Bening' },
  { value: 'Yellow', label: 'Kuning' },
  { value: 'Green', label: 'Hijau' },
  { value: 'Bloody', label: 'Berdarah' },
];

const FEVER_OPTIONS = [
  { value: 'None', label: 'Tidak Ada' },
  { value: 'Low', label: 'Rendah' },
  { value: 'Moderate', label: 'Sedang' },
  { value: 'High', label: 'Tinggi' },
];

export default function ScreeningForm({
  formData,
  errors,
  isDisabled,
  isSubmitting = false,
  submitError = '',
  hasResult,
  onFieldChange,
  onSubmit,
  onReset,
  onApplyPositive,
  onApplyNegative,
  onNavigate,
}) {
  const fieldsDisabled = Boolean(isDisabled || isSubmitting);

  return (
    <div className="flex flex-col gap-6">
      {/* Top Breadcrumb & Quick Demo Presets */}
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
          <span className="font-semibold text-[#1C2B24]">Periksa</span>
          <span aria-hidden="true">›</span>
          {hasResult ? (
            <button
              type="button"
              onClick={() => onNavigate('hasil')}
              className="transition-colors hover:text-[#1C2B24]"
            >
              Hasil
            </button>
          ) : (
            <span>Hasil</span>
          )}
        </nav>

        <div className="flex flex-wrap items-center gap-2">
          <span className="text-[13px] font-medium leading-[18px] text-[#526058]">Simulasi:</span>
          <button
            type="button"
            disabled={fieldsDisabled}
            onClick={onApplyPositive}
            className="rounded-full border border-[#F3C4C0] bg-[#FDF1F0] px-3.5 py-1.5 text-[13px] font-medium leading-[18px] text-[#A62626] transition-opacity duration-150 hover:opacity-90 disabled:opacity-60"
          >
            Pasien Positif
          </button>
          <button
            type="button"
            disabled={fieldsDisabled}
            onClick={onApplyNegative}
            className="rounded-full border border-[#BDD8C9] bg-[#EAF3EE] px-3.5 py-1.5 text-[13px] font-medium leading-[18px] text-[#245340] transition-opacity duration-150 hover:opacity-90 disabled:opacity-60"
          >
            Pasien Negatif
          </button>
        </div>
      </div>

      <form id="screening-form" onSubmit={onSubmit} className="flex flex-col gap-6" noValidate>
        {/* Card 1: 01 · Data Pasien & Tanda Vital */}
        <section className="flex flex-col gap-6 rounded-[20px] border border-[#E6DFD3] bg-white p-6 shadow-[0_4px_20px_rgba(28,43,36,0.04)] sm:p-8">
          <header className="border-b border-[#E6DFD3] pb-4">
            <h1 className="font-headline text-[24px] font-semibold leading-[30px] tracking-[-0.02em] text-[#1C2B24]">
              01 · Data Pasien &amp; Tanda Vital
            </h1>
            <p className="mt-1 text-[14px] font-medium leading-[20px] text-[#526058]">
              Isi data diri dasar, suhu tubuh, dan kadar oksigen darah jika tersedia.
            </p>
          </header>

          {/* Nama Pasien */}
          <label htmlFor="input-nama-pasien" className="flex flex-col gap-1">
            <span className="text-[15px] font-semibold leading-[21px] text-[#1C2B24]">
              Nama Pasien <span className="text-[#C53030]" aria-hidden="true">*</span>
            </span>
            <input
              id="input-nama-pasien"
              type="text"
              required
              autoComplete="name"
              value={formData.patientName ?? ''}
              disabled={fieldsDisabled}
              onChange={(e) => onFieldChange('patientName', e.target.value)}
              placeholder="Masukkan nama lengkap pasien"
              aria-invalid={Boolean(errors.patientName)}
              className={[
                'h-12 w-full rounded-[14px] border bg-white px-4 text-[16px] leading-[26px] text-[#1C2B24] transition-colors focus:outline-none focus:ring-2 disabled:opacity-60',
                errors.patientName
                  ? 'border-[#C53030] focus:border-[#C53030] focus:ring-[#C53030]/20'
                  : 'border-[#E6DFD3] focus:border-[#2F5D4B] focus:ring-[#2F5D4B]/20',
              ].join(' ')}
            />
            {errors.patientName ? (
              <span className="text-[13px] font-medium leading-[18px] text-[#C53030]">
                {errors.patientName}
              </span>
            ) : (
              <span className="text-[13px] font-medium leading-[18px] text-[#526058]">
                Wajib diisi untuk menampilkan identitas pasien pada hasil dan riwayat
              </span>
            )}
          </label>

          {/* Jenis Kelamin */}
          <SegmentedControl
            label="Jenis Kelamin"
            options={GENDER_OPTIONS}
            value={formData.Gender}
            onChange={(val) => onFieldChange('Gender', val)}
            disabled={fieldsDisabled}
            columnsClass="grid-cols-2 sm:inline-grid sm:grid-cols-2 max-w-md"
          />

          {/* 3 Numeric Inputs in a row */}
          <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
            <label htmlFor="input-usia" className="flex flex-col gap-1">
              <span className="text-[15px] font-semibold leading-[21px] text-[#1C2B24]">
                Usia (tahun)
              </span>
              <input
                id="input-usia"
                type="text"
                inputMode="numeric"
                value={formData.Age}
                disabled={fieldsDisabled}
                onChange={(e) => onFieldChange('Age', e.target.value)}
                placeholder="Contoh: 54"
                aria-invalid={Boolean(errors.Age)}
                className={[
                  'h-12 w-full rounded-[14px] border bg-white px-4 text-[16px] leading-[26px] text-[#1C2B24] tabular-nums transition-colors focus:outline-none focus:ring-2 disabled:opacity-60',
                  errors.Age
                    ? 'border-[#C53030] focus:border-[#C53030] focus:ring-[#C53030]/20'
                    : 'border-[#E6DFD3] focus:border-[#2F5D4B] focus:ring-[#2F5D4B]/20',
                ].join(' ')}
              />
              {errors.Age ? (
                <span className="text-[13px] font-medium leading-[18px] text-[#C53030]">
                  {errors.Age}
                </span>
              ) : (
                <span className="text-[13px] font-medium leading-[18px] text-[#526058]">
                  Isi usia pasien antara 1–120 tahun
                </span>
              )}
            </label>

            <label htmlFor="input-suhu" className="flex flex-col gap-1">
              <span className="text-[15px] font-semibold leading-[21px] text-[#1C2B24]">
                Suhu Tubuh (°C)
              </span>
              <input
                id="input-suhu"
                type="text"
                inputMode="decimal"
                value={formData.Temperature}
                disabled={fieldsDisabled}
                onChange={(e) => onFieldChange('Temperature', e.target.value)}
                placeholder="Contoh: 39,2 atau 39.2"
                aria-invalid={Boolean(errors.Temperature)}
                className={[
                  'h-12 w-full rounded-[14px] border bg-white px-4 text-[16px] leading-[26px] text-[#1C2B24] tabular-nums transition-colors focus:outline-none focus:ring-2 disabled:opacity-60',
                  errors.Temperature
                    ? 'border-[#C53030] focus:border-[#C53030] focus:ring-[#C53030]/20'
                    : 'border-[#E6DFD3] focus:border-[#2F5D4B] focus:ring-[#2F5D4B]/20',
                ].join(' ')}
              />
              {errors.Temperature ? (
                <span className="text-[13px] font-medium leading-[18px] text-[#C53030]">
                  {errors.Temperature}
                </span>
              ) : (
                <span className="text-[13px] font-medium leading-[18px] text-[#526058]">
                  Suhu normal biasanya 36,1 °C – 37,2 °C
                </span>
              )}
            </label>

            <label htmlFor="input-spo2" className="flex flex-col gap-1">
              <span className="text-[15px] font-semibold leading-[21px] text-[#1C2B24]">
                Saturasi Oksigen (%) — Opsional
              </span>
              <input
                id="input-spo2"
                type="text"
                inputMode="decimal"
                value={formData.Oxygen_saturation}
                disabled={fieldsDisabled}
                onChange={(e) => onFieldChange('Oxygen_saturation', e.target.value)}
                placeholder="Contoh: 98 (kosong = 93%)"
                aria-invalid={Boolean(errors.Oxygen_saturation)}
                className={[
                  'h-12 w-full rounded-[14px] border bg-white px-4 text-[16px] leading-[26px] text-[#1C2B24] tabular-nums transition-colors focus:outline-none focus:ring-2 disabled:opacity-60',
                  errors.Oxygen_saturation
                    ? 'border-[#C53030] focus:border-[#C53030] focus:ring-[#C53030]/20'
                    : 'border-[#E6DFD3] focus:border-[#2F5D4B] focus:ring-[#2F5D4B]/20',
                ].join(' ')}
              />
              {errors.Oxygen_saturation ? (
                <span className="text-[13px] font-medium leading-[18px] text-[#C53030]">
                  {errors.Oxygen_saturation}
                </span>
              ) : (
                <span className="text-[13px] font-medium leading-[18px] text-[#526058]">
                  Normal: 95% – 100%, boleh dikosongkan jika tidak diukur
                </span>
              )}
            </label>
          </div>
        </section>

        {/* Card 2: 02 · Gejala Pernapasan */}
        <section className="flex flex-col gap-6 rounded-[20px] border border-[#E6DFD3] bg-white p-6 shadow-[0_4px_20px_rgba(28,43,36,0.04)] sm:p-8">
          <header className="border-b border-[#E6DFD3] pb-4">
            <h2 className="font-headline text-[24px] font-semibold leading-[30px] tracking-[-0.02em] text-[#1C2B24]">
              02 · Gejala Pernapasan
            </h2>
            <p className="mt-1 text-[14px] font-medium leading-[20px] text-[#526058]">
              Pilih keluhan pernapasan yang sedang dialami pasien saat ini.
            </p>
          </header>

          <SegmentedControl
            label="Batuk"
            options={COUGH_OPTIONS}
            value={formData.Cough}
            onChange={(val) => onFieldChange('Cough', val)}
            disabled={fieldsDisabled}
            columnsClass="grid-cols-2 sm:grid-cols-4"
          />

          <SegmentedControl
            label="Sesak Napas"
            options={SEVERITY_OPTIONS}
            value={formData.Shortness_of_breath}
            onChange={(val) => onFieldChange('Shortness_of_breath', val)}
            disabled={fieldsDisabled}
            columnsClass="grid-cols-2 sm:grid-cols-4"
          />

          <SegmentedControl
            label="Suara Napas Tambahan (Crackles)"
            options={YES_NO_OPTIONS}
            value={formData.Crackles}
            onChange={(val) => onFieldChange('Crackles', val)}
            disabled={fieldsDisabled}
            columnsClass="grid-cols-2 sm:inline-grid sm:grid-cols-2 max-w-md"
          />

          <SegmentedControl
            label="Warna Dahak"
            options={SPUTUM_OPTIONS}
            value={formData.Sputum_color}
            onChange={(val) => onFieldChange('Sputum_color', val)}
            disabled={fieldsDisabled}
            columnsClass="grid-cols-2 sm:grid-cols-5"
          />
        </section>

        {/* Card 3: 03 · Gejala Umum */}
        <section className="flex flex-col gap-6 rounded-[20px] border border-[#E6DFD3] bg-white p-6 shadow-[0_4px_20px_rgba(28,43,36,0.04)] sm:p-8">
          <header className="border-b border-[#E6DFD3] pb-4">
            <h2 className="font-headline text-[24px] font-semibold leading-[30px] tracking-[-0.02em] text-[#1C2B24]">
              03 · Gejala Umum
            </h2>
            <p className="mt-1 text-[14px] font-medium leading-[20px] text-[#526058]">
              Pilih keluhan lain yang menyertai seperti demam, nyeri dada, kelelahan, atau linglung.
            </p>
          </header>

          <SegmentedControl
            label="Demam"
            options={FEVER_OPTIONS}
            value={formData.Fever}
            onChange={(val) => onFieldChange('Fever', val)}
            disabled={fieldsDisabled}
            columnsClass="grid-cols-2 sm:grid-cols-4"
          />

          <SegmentedControl
            label="Nyeri Dada"
            options={SEVERITY_OPTIONS}
            value={formData.Chest_pain}
            onChange={(val) => onFieldChange('Chest_pain', val)}
            disabled={fieldsDisabled}
            columnsClass="grid-cols-2 sm:grid-cols-4"
          />

          <SegmentedControl
            label="Kelelahan"
            options={SEVERITY_OPTIONS}
            value={formData.Fatigue}
            onChange={(val) => onFieldChange('Fatigue', val)}
            disabled={fieldsDisabled}
            columnsClass="grid-cols-2 sm:grid-cols-4"
          />

          <SegmentedControl
            label="Penurunan Kesadaran / Linglung"
            options={YES_NO_OPTIONS}
            value={formData.Confusion}
            onChange={(val) => onFieldChange('Confusion', val)}
            disabled={fieldsDisabled}
            columnsClass="grid-cols-2 sm:inline-grid sm:grid-cols-2 max-w-md"
          />
        </section>

        {/* Submit Error Banner */}
        {submitError && (
          <div
            role="alert"
            className="flex items-start gap-3 rounded-[20px] border border-[#F3C4C0] bg-[#FDF1F0] p-5"
          >
            <AlertCircle
              className="mt-0.5 h-5 w-5 shrink-0 text-[#A62626]"
              strokeWidth={1.75}
              aria-hidden="true"
            />
            <div>
              <h3 className="text-[15px] font-semibold text-[#A62626]">
                Analisis Diagnosis Gagal Diproses
              </h3>
              <p className="mt-0.5 text-[14px] text-[#1C2B24]">{submitError}</p>
            </div>
          </div>
        )}

        {/* Form Action Bar */}
        <div className="flex flex-wrap items-center justify-between gap-4 pt-1">
          <button
            type="button"
            disabled={fieldsDisabled}
            onClick={onReset}
            className="inline-flex h-12 items-center justify-center gap-2 rounded-full border border-[#C53030] bg-white px-6 text-[15px] font-semibold leading-[21px] text-[#C53030] transition-colors duration-150 hover:bg-[#FEF2F2] disabled:opacity-60"
          >
            <RotateCcw className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
            <span>Reset Form</span>
          </button>

          <button
            type="submit"
            disabled={fieldsDisabled}
            aria-busy={isSubmitting}
            className="inline-flex h-12 min-w-[200px] items-center justify-center gap-2 rounded-full bg-[#2F5D4B] px-8 text-[15px] font-semibold leading-[21px] text-white transition-all duration-150 hover:bg-[#234739] disabled:cursor-not-allowed disabled:opacity-75"
          >
            {isSubmitting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" strokeWidth={2} aria-hidden="true" />
                <span>Menganalisis...</span>
              </>
            ) : (
              <>
                <Stethoscope className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                <span>Analisis Diagnosis</span>
              </>
            )}
          </button>
        </div>
      </form>
    </div>
  );
}
