import React from 'react';
import { AlertCircle, FileSpreadsheet, History, Loader2, RefreshCw, Trash2 } from 'lucide-react';
import { exportHistoryToExcel } from '../utils/exportExcel.js';

function formatIdDecimal(val, decimals = 1) {
  if (val === null || val === undefined || val === '') return '-';
  if (!Number.isFinite(Number(val))) return '-';
  return Number(val).toFixed(decimals).replace('.', ',');
}

function formatDateParts(isoString) {
  try {
    const date = new Date(isoString);
    if (Number.isNaN(date.getTime())) {
      return { dateStr: '-', timeStr: '' };
    }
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
    return { dateStr, timeStr: `${timeStr.replace('.', ':')} WIB` };
  } catch {
    return { dateStr: '-', timeStr: '' };
  }
}

export default function HistorySection({
  items,
  isLoading = false,
  error = '',
  deletingId = null,
  loadingDetailId = null,
  isClearingAll = false,
  onRetry,
  onLoadItem,
  onDeleteItem,
  onRequestClearAll,
  onGoToScreening,
}) {
  const handleExportExcel = () => {
    if (!items || items.length === 0) return;
    exportHistoryToExcel(items);
  };

  return (
    <div className="flex flex-col gap-6">
      {/* Header Row */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-headline text-[32px] font-semibold leading-[38px] tracking-[-0.02em] text-[#1C2B24]">
            Riwayat Pemeriksaan
          </h1>
          <p className="mt-1 text-[15px] font-normal leading-[24px] text-[#526058] tabular-nums">
            {items.length} pemeriksaan tersimpan di database
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            disabled={items.length === 0 || isClearingAll}
            onClick={handleExportExcel}
            className="inline-flex h-11 items-center justify-center gap-2 rounded-full border border-[#2F5D4B] bg-[#2F5D4B] px-6 text-[14px] font-medium leading-[20px] text-white transition-colors duration-150 hover:bg-[#234739] disabled:cursor-not-allowed disabled:border-[#BDD8C9] disabled:bg-[#EAF3EE] disabled:text-[#526058] disabled:opacity-70"
          >
            <FileSpreadsheet className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
            <span>Unduh Excel</span>
          </button>

          {items.length > 0 && (
            <button
              type="button"
              disabled={isClearingAll}
              onClick={onRequestClearAll}
              className="inline-flex h-11 items-center justify-center gap-2 rounded-full border border-[#C53030] bg-white px-6 text-[14px] font-medium leading-[20px] text-[#C53030] transition-colors duration-150 hover:bg-[#FEF2F2] disabled:opacity-60"
            >
              <Trash2 className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
              <span>Hapus Semua Riwayat</span>
            </button>
          )}
        </div>
      </div>

      {/* Error State */}
      {error && (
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
              <h2 className="text-[15px] font-semibold text-[#A62626]">
                Gagal Memuat Riwayat Pemeriksaan
              </h2>
              <p className="mt-0.5 text-[14px] text-[#1C2B24]">{error}</p>
            </div>
          </div>
          {onRetry && (
            <button
              type="button"
              onClick={onRetry}
              className="inline-flex h-10 shrink-0 items-center justify-center gap-2 rounded-full border border-[#C53030] bg-white px-4 text-[14px] font-medium text-[#C53030] transition-colors hover:bg-[#FEF2F2]"
            >
              <RefreshCw className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
              <span>Coba Lagi</span>
            </button>
          )}
        </div>
      )}

      {/* Initial Loading State */}
      {isLoading && items.length === 0 ? (
        <section
          role="status"
          aria-live="polite"
          className="flex items-center justify-center gap-3 rounded-[20px] border border-[#E6DFD3] bg-white p-12 text-[15px] text-[#526058] shadow-[0_4px_20px_rgba(28,43,36,0.04)]"
        >
          <Loader2
            className="h-5 w-5 animate-spin text-[#2F5D4B]"
            strokeWidth={1.75}
            aria-hidden="true"
          />
          <span>Memuat riwayat pemeriksaan dari database...</span>
        </section>
      ) : items.length === 0 ? (
        /* Empty State */
        <section className="flex flex-col items-center gap-4 rounded-[20px] border border-[#E6DFD3] bg-white p-8 text-center shadow-[0_4px_20px_rgba(28,43,36,0.04)] sm:p-12">
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl border border-[#E6DFD3] bg-[#F4EFE6] text-[#2F5D4B]">
            <History className="h-7 w-7" strokeWidth={1.75} aria-hidden="true" />
          </div>
          <h2 className="font-headline text-[24px] font-semibold leading-[30px] tracking-[-0.02em] text-[#1C2B24]">
            Belum Ada Riwayat Pemeriksaan
          </h2>
          <p className="max-w-md text-[15px] font-normal leading-[24px] text-[#526058]">
            Hasil pemeriksaan yang Anda analisis akan otomatis tersimpan di database agar mudah
            dipantau kembali kapan saja.
          </p>
          <div className="pt-2">
            <button
              type="button"
              onClick={onGoToScreening}
              className="inline-flex h-12 items-center justify-center gap-2 rounded-full bg-[#2F5D4B] px-8 text-[15px] font-semibold leading-[21px] text-white transition-colors duration-150 hover:bg-[#234739]"
            >
              <span>Mulai Pemeriksaan Pertama →</span>
            </button>
          </div>
        </section>
      ) : (
        /* Full-Width History Table Card */
        <section className="overflow-hidden rounded-[20px] border border-[#E6DFD3] bg-white shadow-[0_4px_20px_rgba(28,43,36,0.04)]">
          <div className="w-full overflow-x-auto">
            <table className="w-full border-collapse text-left">
              <thead className="border-b border-[#E6DFD3] bg-[#F4EFE6]">
                <tr>
                  <th
                    scope="col"
                    className="px-4 py-3.5 text-[14px] font-medium leading-[20px] text-[#526058]"
                  >
                    Waktu
                  </th>
                  <th
                    scope="col"
                    className="px-4 py-3.5 text-[14px] font-medium leading-[20px] text-[#526058]"
                  >
                    Hasil
                  </th>
                  <th
                    scope="col"
                    className="px-4 py-3.5 text-[14px] font-medium leading-[20px] text-[#526058]"
                  >
                    Ringkasan Pasien
                  </th>
                  <th
                    scope="col"
                    className="px-4 py-3.5 text-right text-[14px] font-medium leading-[20px] text-[#526058]"
                  >
                    Keyakinan
                  </th>
                  <th
                    scope="col"
                    className="px-4 py-3.5 text-right text-[14px] font-medium leading-[20px] text-[#526058]"
                  >
                    Aksi
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E6DFD3] text-[15px] font-normal leading-[24px]">
                {items.map((item) => {
                  const { dateStr, timeStr } = formatDateParts(item.created_at);
                  const isPositive =
                    typeof item.explanation_json?.isPositive === 'boolean'
                      ? item.explanation_json.isPositive
                      : Number(item.diagnosis_code) === 1;

                  const patientName =
                    String(item.nama_pasien ?? '').trim() || 'Pasien Tanpa Nama';

                  const parsedNumeric = item.explanation_json?.parsedNumeric || {};
                  const rawAge = item.age ?? parsedNumeric?.Age?.value;
                  const rawTemp = item.temperature ?? parsedNumeric?.Temperature?.value;
                  const rawSpo2 =
                    item.oxygen_saturation ?? parsedNumeric?.Oxygen_saturation?.value;

                  const ageText =
                    rawAge !== null && rawAge !== undefined && Number.isFinite(Number(rawAge))
                      ? `${Math.round(Number(rawAge))} th`
                      : '-';
                  const tempText =
                    rawTemp !== null && rawTemp !== undefined && Number.isFinite(Number(rawTemp))
                      ? `${formatIdDecimal(rawTemp, 1)} °C`
                      : '-';
                  const spo2Text =
                    rawSpo2 !== null && rawSpo2 !== undefined && Number.isFinite(Number(rawSpo2))
                      ? `${Math.round(Number(rawSpo2))}%`
                      : '-';

                  const isDeleting = deletingId === item.id;
                  const isLoadingDetail = loadingDetailId === item.id;

                  return (
                    <tr
                      key={item.id}
                      className="transition-colors duration-150 hover:bg-[#FBF8F3]/60"
                    >
                      <td className="px-4 py-4 tabular-nums whitespace-nowrap">
                        <div className="font-semibold text-[#1C2B24]">{dateStr}</div>
                        <div className="text-[13px] font-medium leading-[18px] text-[#526058]">
                          {timeStr}
                        </div>
                      </td>
                      <td className="px-4 py-4">
                        <span
                          className={[
                            'inline-flex items-center rounded-full border px-3 py-1 text-[13px] font-medium leading-[18px] whitespace-nowrap',
                            isPositive
                              ? 'border-[#F3C4C0] bg-[#FDF1F0] text-[#A62626]'
                              : 'border-[#BDD8C9] bg-[#EAF3EE] text-[#245340]',
                          ].join(' ')}
                        >
                          {isPositive ? 'Positif Pneumonia' : 'Negatif'}
                        </span>
                      </td>
                      <td className="px-4 py-4 tabular-nums">
                        <div
                          className="max-w-[230px] truncate font-semibold text-[#1C2B24]"
                          title={patientName}
                        >
                          {patientName}
                        </div>
                        <div className="whitespace-nowrap text-[13px] font-medium leading-[18px] text-[#526058]">
                          {ageText} · {tempText} · SpO2 {spo2Text}
                        </div>
                      </td>
                      <td className="px-4 py-4 text-right tabular-nums whitespace-nowrap">
                        <div className="font-semibold text-[#1C2B24]">
                          {formatIdDecimal(item.confidence_pct, 1)}%
                        </div>
                        <div className="text-[13px] font-medium leading-[18px] text-[#526058]">
                          Kemiripan {formatIdDecimal(item.top_similarity_pct, 1)}%
                        </div>
                      </td>
                      <td className="px-4 py-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            disabled={isLoadingDetail || isDeleting || isClearingAll}
                            onClick={() => onLoadItem(item)}
                            className="inline-flex items-center gap-1.5 rounded-full border border-[#E6DFD3] bg-white px-3.5 py-1.5 text-[14px] font-medium leading-[20px] text-[#1C2B24] transition-colors hover:bg-[#F4EFE6] disabled:opacity-60"
                          >
                            {isLoadingDetail && (
                              <Loader2
                                className="h-3.5 w-3.5 animate-spin"
                                strokeWidth={2}
                                aria-hidden="true"
                              />
                            )}
                            <span>Lihat</span>
                          </button>
                          <button
                            type="button"
                            disabled={isDeleting || isLoadingDetail || isClearingAll}
                            onClick={() => onDeleteItem(item.id)}
                            className="inline-flex items-center gap-1.5 rounded-full border border-[#C53030] bg-white px-3.5 py-1.5 text-[14px] font-medium leading-[20px] text-[#C53030] transition-colors hover:bg-[#FEF2F2] disabled:opacity-60"
                          >
                            {isDeleting && (
                              <Loader2
                                className="h-3.5 w-3.5 animate-spin"
                                strokeWidth={2}
                                aria-hidden="true"
                              />
                            )}
                            <span>Hapus</span>
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}
