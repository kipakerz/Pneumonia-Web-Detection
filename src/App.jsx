import React, { useCallback, useEffect, useState } from 'react';
import { AlertCircle, RefreshCw } from 'lucide-react';
import LandingIntro from './components/LandingIntro';
import ScreeningForm from './components/ScreeningForm';
import ResultPanel from './components/ResultPanel';
import HistorySection from './components/HistorySection';
import ConfirmModal from './components/ConfirmModal';
import {
  DEFAULT_FORM_VALUES,
  DEFAULT_K,
  EXAMPLE_NEGATIVE_CASE,
  EXAMPLE_POSITIVE_CASE,
  parseOptionalNumeric,
} from './constants/screening';
import {
  createExamination,
  deleteAllExaminations,
  deleteExamination,
  getExaminationById,
  getExaminations,
  getStats,
} from './services/api';

function validateForm(formData) {
  const errors = {};

  if (String(formData.patientName ?? '').trim() === '') {
    errors.patientName = 'Nama pasien wajib diisi.';
  }

  if (String(formData.Age ?? '').trim() !== '') {
    const age = parseOptionalNumeric(formData.Age);
    if (age === null) {
      errors.Age = 'Masukkan angka usia yang valid.';
    } else if (age < 0 || age > 120) {
      errors.Age = 'Usia harus berada di rentang 0 sampai 120 tahun.';
    }
  }

  if (String(formData.Temperature ?? '').trim() !== '') {
    const temp = parseOptionalNumeric(formData.Temperature, { isTemperature: true });
    if (temp === null) {
      errors.Temperature = 'Masukkan angka suhu yang valid (contoh: 39,2 atau 39.2).';
    } else if (temp < 30 || temp > 45) {
      errors.Temperature = 'Suhu tubuh harus di rentang 30,0 sampai 45,0 °C.';
    }
  }

  if (String(formData.Oxygen_saturation ?? '').trim() !== '') {
    const spo2 = parseOptionalNumeric(formData.Oxygen_saturation);
    if (spo2 === null) {
      errors.Oxygen_saturation = 'Masukkan angka SpO2 yang valid (contoh: 96).';
    } else if (spo2 < 50 || spo2 > 100) {
      errors.Oxygen_saturation = 'SpO2 harus berada di rentang 50 sampai 100%.';
    }
  }

  return errors;
}

function mapValidationErrors(serverErrors) {
  if (!serverErrors || typeof serverErrors !== 'object') return {};
  const fieldMap = {
    nama_pasien: 'patientName',
    age: 'Age',
    temperature: 'Temperature',
    oxygen_saturation: 'Oxygen_saturation',
  };
  const mapped = {};
  for (const [key, messages] of Object.entries(serverErrors)) {
    const targetKey = fieldMap[key];
    if (targetKey && Array.isArray(messages) && messages[0]) {
      mapped[targetKey] = messages[0];
    }
  }
  return mapped;
}

function examinationToFormValues(exam) {
  if (!exam) return DEFAULT_FORM_VALUES;
  return {
    patientName: exam.nama_pasien ?? '',
    Gender: exam.gender ?? 'M',
    Age: exam.age !== null && exam.age !== undefined ? String(exam.age) : '',
    Temperature:
      exam.temperature !== null && exam.temperature !== undefined ? String(exam.temperature) : '',
    Oxygen_saturation:
      exam.oxygen_saturation !== null && exam.oxygen_saturation !== undefined
        ? String(exam.oxygen_saturation)
        : '',
    Cough: exam.cough ?? 'None',
    Shortness_of_breath: exam.shortness_of_breath ?? 'None',
    Crackles: exam.crackles ?? 'No',
    Sputum_color: exam.sputum_color ?? 'None',
    Fever: exam.fever ?? 'None',
    Chest_pain: exam.chest_pain ?? 'None',
    Fatigue: exam.fatigue ?? 'None',
    Confusion: exam.confusion ?? 'No',
  };
}

export default function App() {
  const [activePage, setActivePage] = useState('dashboard'); // 'dashboard' | 'isi-data' | 'hasil' | 'riwayat'

  const [stats, setStats] = useState({
    reference_cases: 710,
    k_value: DEFAULT_K,
    examinations: 0,
  });
  const [serverStatus, setServerStatus] = useState('loading'); // 'loading' | 'ready' | 'error'
  const [serverError, setServerError] = useState('');
  const [reloadNonce, setReloadNonce] = useState(0);

  const [formData, setFormData] = useState(DEFAULT_FORM_VALUES);
  const [formErrors, setFormErrors] = useState({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');

  const [activeExamination, setActiveExamination] = useState(null);

  const [history, setHistory] = useState([]);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [historyError, setHistoryError] = useState('');
  const [loadingDetailId, setLoadingDetailId] = useState(null);
  const [deletingId, setDeletingId] = useState(null);
  const [isClearingAll, setIsClearingAll] = useState(false);
  const [isClearModalOpen, setIsClearModalOpen] = useState(false);

  // Muat statistik awal (/api/stats) & daftar riwayat (/api/examinations) dari backend Laravel
  useEffect(() => {
    const controller = new AbortController();
    let isActive = true;

    async function fetchInitialData() {
      setServerStatus('loading');
      setServerError('');
      setHistoryLoading(true);
      setHistoryError('');

      try {
        const [statsData, examinationsData] = await Promise.all([
          getStats({ signal: controller.signal }),
          getExaminations({ signal: controller.signal }),
        ]);

        if (!isActive) return;

        setStats({
          reference_cases: Number(statsData?.reference_cases ?? 710),
          k_value: Number(statsData?.k_value ?? DEFAULT_K),
          examinations: Number(statsData?.examinations ?? examinationsData.length),
        });
        setHistory(examinationsData);
        setServerStatus('ready');
      } catch (err) {
        if (err?.name === 'AbortError') return;
        if (!isActive) return;
        const msg =
          err?.message ||
          'Tidak dapat terhubung ke server backend Laravel. Pastikan php artisan serve sedang berjalan.';
        setServerError(msg);
        setHistoryError(msg);
        setServerStatus('error');
      } finally {
        if (isActive) {
          setHistoryLoading(false);
        }
      }
    }

    fetchInitialData();

    return () => {
      isActive = false;
      controller.abort();
    };
  }, [reloadNonce]);

  const refreshExaminations = useCallback(async () => {
    setHistoryLoading(true);
    setHistoryError('');
    try {
      const [examinationsData, statsData] = await Promise.all([
        getExaminations(),
        getStats(),
      ]);
      setHistory(examinationsData);
      setStats({
        reference_cases: Number(statsData?.reference_cases ?? 710),
        k_value: Number(statsData?.k_value ?? DEFAULT_K),
        examinations: Number(statsData?.examinations ?? examinationsData.length),
      });
      setServerStatus('ready');
      setServerError('');
    } catch (err) {
      const msg =
        err?.message || 'Gagal memuat riwayat pemeriksaan dari server backend Laravel.';
      setHistoryError(msg);
    } finally {
      setHistoryLoading(false);
    }
  }, []);

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [activePage]);

  const navigateTo = useCallback(
    (page) => {
      window.scrollTo(0, 0);
      setActivePage(page);
      if (page === 'riwayat') {
        refreshExaminations();
      }
    },
    [refreshExaminations]
  );

  const handleFieldChange = useCallback((name, value) => {
    setFormData((prev) => ({ ...prev, [name]: value }));
    setSubmitError('');
    setFormErrors((prev) => {
      if (!prev[name]) return prev;
      const next = { ...prev };
      delete next[name];
      return next;
    });
  }, []);

  const handleSubmit = useCallback(
    async (e) => {
      e.preventDefault();
      if (isSubmitting) return;

      const errors = validateForm(formData);
      setFormErrors(errors);
      setSubmitError('');

      if (Object.keys(errors).length > 0) {
        const errorFieldMap = {
          patientName: 'input-nama-pasien',
          Age: 'input-usia',
          Temperature: 'input-suhu',
          Oxygen_saturation: 'input-spo2',
        };
        const firstInvalidKey = Object.keys(errors)[0];
        const targetId = errorFieldMap[firstInvalidKey];
        if (targetId) {
          const el = document.getElementById(targetId);
          el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
          el?.focus();
        }
        return;
      }

      setIsSubmitting(true);
      try {
        const payload = {
          nama_pasien: String(formData.patientName ?? '').trim(),
          gender: formData.Gender,
          age: String(formData.Age ?? '').trim() === '' ? null : String(formData.Age).trim(),
          temperature:
            String(formData.Temperature ?? '').trim() === ''
              ? null
              : String(formData.Temperature).trim(),
          oxygen_saturation:
            String(formData.Oxygen_saturation ?? '').trim() === ''
              ? null
              : String(formData.Oxygen_saturation).trim(),
          cough: formData.Cough,
          fever: formData.Fever,
          shortness_of_breath: formData.Shortness_of_breath,
          chest_pain: formData.Chest_pain,
          fatigue: formData.Fatigue,
          confusion: formData.Confusion,
          crackles: formData.Crackles,
          sputum_color: formData.Sputum_color,
        };

        const savedExamination = await createExamination(payload);
        setActiveExamination(savedExamination);
        setHistory((prev) => [
          savedExamination,
          ...prev.filter((item) => item.id !== savedExamination.id),
        ]);
        setStats((prev) => ({
          ...prev,
          examinations: prev.examinations + 1,
        }));
        setServerStatus('ready');
        setServerError('');
        navigateTo('hasil');
      } catch (err) {
        if (err?.validationErrors) {
          const mapped = mapValidationErrors(err.validationErrors);
          if (Object.keys(mapped).length > 0) {
            setFormErrors(mapped);
          }
        }
        setSubmitError(
          err?.message || 'Gagal memproses analisis diagnosis. Pastikan server Laravel aktif.'
        );
      } finally {
        setIsSubmitting(false);
      }
    },
    [formData, isSubmitting, navigateTo]
  );

  const handleReset = useCallback(() => {
    setFormData(DEFAULT_FORM_VALUES);
    setFormErrors({});
    setSubmitError('');
  }, []);

  const handleApplyExample = useCallback((exampleData) => {
    setFormData({ ...exampleData });
    setFormErrors({});
    setSubmitError('');
  }, []);

  const handleLoadHistoryItem = useCallback(
    async (item) => {
      setLoadingDetailId(item.id);
      setHistoryError('');
      try {
        const detail = await getExaminationById(item.id);
        setActiveExamination(detail);
        setFormData(examinationToFormValues(detail));
        setFormErrors({});
        navigateTo('hasil');
      } catch (err) {
        setHistoryError(
          err?.message || 'Gagal mengambil detail pemeriksaan dari server backend Laravel.'
        );
      } finally {
        setLoadingDetailId(null);
      }
    },
    [navigateTo]
  );

  const handleDeleteHistoryItem = useCallback(async (id) => {
    setDeletingId(id);
    setHistoryError('');
    try {
      await deleteExamination(id);
      setHistory((prev) => prev.filter((item) => item.id !== id));
      setStats((prev) => ({
        ...prev,
        examinations: Math.max(0, prev.examinations - 1),
      }));
    } catch (err) {
      setHistoryError(err?.message || 'Gagal menghapus riwayat pemeriksaan di server.');
    } finally {
      setDeletingId(null);
    }
  }, []);

  const handleConfirmClearAll = useCallback(async () => {
    setIsClearingAll(true);
    setHistoryError('');
    try {
      await deleteAllExaminations();
      setHistory([]);
      setStats((prev) => ({ ...prev, examinations: 0 }));
      setIsClearModalOpen(false);
    } catch (err) {
      setHistoryError(err?.message || 'Gagal menghapus semua riwayat pemeriksaan di server.');
      setIsClearModalOpen(false);
    } finally {
      setIsClearingAll(false);
    }
  }, []);

  const handleNewExamination = useCallback(() => {
    setFormData(DEFAULT_FORM_VALUES);
    setFormErrors({});
    setSubmitError('');
    navigateTo('isi-data');
  }, [navigateTo]);

  const navTabs = [
    { id: 'dashboard', label: 'Beranda' },
    { id: 'isi-data', label: 'Periksa' },
    { id: 'hasil', label: 'Hasil' },
    { id: 'riwayat', label: `Riwayat (${stats.examinations})` },
  ];

  return (
    <div className="min-h-screen bg-[#FBF8F3] text-[#1C2B24]">
      {/* Fixed Top Header (80px) */}
      <header className="fixed top-0 left-0 right-0 z-50 h-20 border-b border-[#E6DFD3] bg-[#FBF8F3]/95 backdrop-blur-sm">
        <div className="mx-auto flex h-full w-full max-w-[1040px] items-center justify-between gap-3 px-4 sm:px-6">
          <button
            type="button"
            onClick={() => navigateTo('dashboard')}
            className="flex shrink-0 items-center gap-3 rounded-xl text-left transition-opacity hover:opacity-90"
          >
            <img
              src="/logo-pneumonia-cbr.png"
              alt="Logo Deteksi Pneumonia"
              width="40"
              height="40"
              className="h-10 w-10 shrink-0 rounded-xl object-cover"
            />
            <span className="font-headline text-[16px] font-semibold leading-[22px] tracking-[-0.01em] text-[#1C2B24] whitespace-nowrap sm:text-[20px] sm:leading-[26px]">
              Deteksi Pneumonia
            </span>
          </button>

          <nav
            aria-label="Navigasi utama"
            className="flex min-w-0 items-center gap-1 overflow-x-auto py-1"
          >
            {navTabs.map((tab) => {
              const isActive = activePage === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => navigateTo(tab.id)}
                  aria-current={isActive ? 'page' : undefined}
                  className={[
                    'shrink-0 rounded-full px-3 py-2 text-[13px] font-medium leading-[20px] whitespace-nowrap transition-colors duration-150 sm:px-4 sm:text-[14px]',
                    tab.id === 'riwayat' ? 'tabular-nums' : '',
                    isActive
                      ? 'bg-[#2F5D4B] text-white'
                      : 'text-[#526058] hover:bg-[#F4EFE6] hover:text-[#1C2B24]',
                  ].join(' ')}
                >
                  {tab.label}
                </button>
              );
            })}
          </nav>
        </div>
      </header>

      {/* Main Content Container (Uniform across all 4 pages) */}
      <main className="mx-auto w-full max-w-[1040px] px-4 pt-28 pb-12 sm:px-6">
        {/* Initial Loading Banner */}
        {serverStatus === 'loading' && (
          <div className="mb-6">
            <div
              role="status"
              aria-live="polite"
              className="flex items-center gap-3 rounded-[20px] border border-[#E6DFD3] bg-white p-5 text-[15px] text-[#526058] shadow-[0_4px_20px_rgba(28,43,36,0.04)]"
            >
              <RefreshCw
                className="h-5 w-5 animate-spin text-[#2F5D4B]"
                strokeWidth={1.75}
                aria-hidden="true"
              />
              <span>Menghubungkan ke server backend Laravel...</span>
            </div>
          </div>
        )}

        {/* Global Server Unreachable Error Banner */}
        {serverStatus === 'error' && activePage !== 'riwayat' && (
          <div className="mb-6">
            <div
              role="alert"
              className="flex flex-col gap-4 rounded-[20px] border border-[#F3C4C0] bg-[#FDF1F0] p-5 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="flex items-start gap-3">
                <AlertCircle
                  className="mt-0.5 h-5 w-5 shrink-0 text-[#A62626]"
                  strokeWidth={1.75}
                  aria-hidden="true"
                />
                <div>
                  <h2 className="text-[16px] font-semibold text-[#A62626]">
                    Server Backend Tidak Terjangkau
                  </h2>
                  <p className="mt-1 text-[14px] text-[#1C2B24]">{serverError}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setReloadNonce((n) => n + 1)}
                className="inline-flex h-11 shrink-0 items-center justify-center gap-2 rounded-full border border-[#C53030] bg-white px-5 text-[14px] font-medium text-[#C53030] transition-colors hover:bg-[#FEF2F2]"
              >
                <RefreshCw className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                <span>Coba Hubungkan Lagi</span>
              </button>
            </div>
          </div>
        )}

        {/* Page 1: Beranda */}
        {activePage === 'dashboard' && (
          <LandingIntro
            totalCases={stats.reference_cases}
            kValue={stats.k_value}
            totalExaminations={stats.examinations}
            onStartScreening={() => navigateTo('isi-data')}
          />
        )}

        {/* Page 2: Periksa */}
        {activePage === 'isi-data' && (
          <ScreeningForm
            formData={formData}
            errors={formErrors}
            isDisabled={false}
            isSubmitting={isSubmitting}
            submitError={submitError}
            hasResult={Boolean(activeExamination)}
            onFieldChange={handleFieldChange}
            onSubmit={handleSubmit}
            onReset={handleReset}
            onApplyPositive={() => handleApplyExample(EXAMPLE_POSITIVE_CASE)}
            onApplyNegative={() => handleApplyExample(EXAMPLE_NEGATIVE_CASE)}
            onNavigate={navigateTo}
          />
        )}

        {/* Page 3: Hasil */}
        {activePage === 'hasil' && (
          <ResultPanel
            examination={activeExamination}
            kValue={stats.k_value}
            onNewExamination={handleNewExamination}
            onGoToForm={() => navigateTo('isi-data')}
            onGoToHistory={() => navigateTo('riwayat')}
            onNavigate={navigateTo}
          />
        )}

        {/* Page 4: Riwayat */}
        {activePage === 'riwayat' && (
          <HistorySection
            items={history}
            isLoading={historyLoading}
            error={historyError}
            deletingId={deletingId}
            loadingDetailId={loadingDetailId}
            isClearingAll={isClearingAll}
            onRetry={refreshExaminations}
            onLoadItem={handleLoadHistoryItem}
            onDeleteItem={handleDeleteHistoryItem}
            onRequestClearAll={() => setIsClearModalOpen(true)}
            onGoToScreening={() => navigateTo('isi-data')}
          />
        )}
      </main>

      {/* Modal Konfirmasi Hapus Semua Riwayat */}
      <ConfirmModal
        isOpen={isClearModalOpen}
        title="Hapus Semua Riwayat Pemeriksaan?"
        description={`Tindakan ini akan menghapus seluruh ${history.length} catatan pemeriksaan yang tersimpan di database dan tidak dapat dibatalkan.`}
        confirmLabel="Ya, Hapus Semua"
        cancelLabel="Batal"
        isLoading={isClearingAll}
        onConfirm={handleConfirmClearAll}
        onCancel={() => {
          if (!isClearingAll) setIsClearModalOpen(false);
        }}
      />
    </div>
  );
}
