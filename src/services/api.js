const RAW_API_URL = import.meta.env.VITE_API_URL || 'http://127.0.0.1:8000/api';
export const API_BASE_URL = RAW_API_URL.replace(/\/+$/, '');

export class ApiError extends Error {
  constructor(message, { status = null, isNetworkError = false, validationErrors = null } = {}) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.isNetworkError = isNetworkError;
    this.validationErrors = validationErrors;
  }
}

async function request(endpoint, options = {}) {
  const url = `${API_BASE_URL}${endpoint.startsWith('/') ? endpoint : `/${endpoint}`}`;
  const { headers = {}, ...restOptions } = options;

  let response;
  try {
    response = await fetch(url, {
      ...restOptions,
      headers: {
        Accept: 'application/json',
        ...(restOptions.body ? { 'Content-Type': 'application/json' } : {}),
        ...headers,
      },
    });
  } catch (err) {
    if (err?.name === 'AbortError') {
      throw err;
    }
    throw new ApiError(
      'Tidak dapat terhubung ke server backend Laravel. Pastikan server API (php artisan serve) sedang aktif di http://127.0.0.1:8000 lalu coba lagi.',
      { isNetworkError: true }
    );
  }

  let data = null;
  const contentType = response.headers.get('content-type') || '';
  if (contentType.includes('application/json')) {
    try {
      data = await response.json();
    } catch {
      data = null;
    }
  }

  if (!response.ok) {
    if (response.status === 422 && data?.errors) {
      const firstError = Object.values(data.errors).flat()[0];
      throw new ApiError(firstError || data.message || 'Data yang dimasukkan tidak valid.', {
        status: 422,
        validationErrors: data.errors,
      });
    }

    if (response.status === 404) {
      throw new ApiError(data?.message || 'Data pemeriksaan tidak ditemukan di server.', {
        status: 404,
      });
    }

    throw new ApiError(
      data?.message || `Permintaan ke server gagal diproses (HTTP ${response.status}).`,
      { status: response.status }
    );
  }

  return data;
}

/**
 * GET /api/stats
 * Mengembalikan { reference_cases, k_value, examinations }
 */
export async function getStats(options = {}) {
  return request('/stats', {
    method: 'GET',
    ...options,
  });
}

/**
 * POST /api/examinations
 * Mengirim data pasien + gejala ke backend Laravel untuk klasifikasi KNN & penyimpanan DB.
 * Mengembalikan objek pemeriksaan yang baru disimpan (response.data).
 */
export async function createExamination(payload, options = {}) {
  const res = await request('/examinations', {
    method: 'POST',
    body: JSON.stringify(payload),
    ...options,
  });
  return res?.data ?? res;
}

/**
 * GET /api/examinations
 * Mengembalikan array seluruh riwayat pemeriksaan dari database (terbaru lebih dulu).
 */
export async function getExaminations(options = {}) {
  const res = await request('/examinations', {
    method: 'GET',
    ...options,
  });
  return Array.isArray(res?.data) ? res.data : [];
}

/**
 * GET /api/examinations/{id}
 * Mengembalikan detail satu pemeriksaan berdasarkan ID.
 */
export async function getExaminationById(id, options = {}) {
  const res = await request(`/examinations/${encodeURIComponent(id)}`, {
    method: 'GET',
    ...options,
  });
  return res?.data ?? res;
}

/**
 * DELETE /api/examinations/{id}
 * Menghapus satu riwayat pemeriksaan berdasarkan ID.
 */
export async function deleteExamination(id, options = {}) {
  return request(`/examinations/${encodeURIComponent(id)}`, {
    method: 'DELETE',
    ...options,
  });
}

/**
 * DELETE /api/examinations
 * Menghapus seluruh riwayat pemeriksaan di database.
 */
export async function deleteAllExaminations(options = {}) {
  return request('/examinations', {
    method: 'DELETE',
    ...options,
  });
}
