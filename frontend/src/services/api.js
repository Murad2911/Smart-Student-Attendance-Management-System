// ===================================================
// API Service Layer — Axios instance + all API helpers
// Base URL: http://127.0.0.1:5000
// ===================================================

import axios from 'axios';
import { clearSession, getToken } from './auth.js';

const api = axios.create({
  baseURL: 'http://127.0.0.1:5000',
  timeout: 30000,
});

api.interceptors.request.use((config) => {
  const token = getToken();
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      clearSession();
    }
    return Promise.reject(error);
  }
);

// ---- Auth ----

export const login = (username, password) =>
  api.post('/auth/login', { username, password });

export const registerUser = ({ username, password, name, role = 'professor' }) =>
  api.post('/auth/register', { username, password, name, role });

// ---- Students ----

/**
 * Register a new student.
 * @param {FormData} formData — fields: name, university_id, level, image (File)
 */
export const registerStudent = (formData) =>
  api.post('/students/register', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });

// ---- Attendance ----

/**
 * Check attendance from a webcam screenshot.
 * @param {File} imageFile — JPEG/PNG file captured from the webcam
 */
export const checkAttendance = (imageFile) => {
  const formData = new FormData();
  formData.append('image', imageFile, 'capture.jpg');
  return api.post('/attendance/check', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
};

export const manualAttendance = (university_id) =>
  api.post('/attendance/manual', { university_id });

// ---- Reports ----

/**
 * Get paginated attendance records.
 * @param {{ page, per_page, date, university_id }} params
 */
export const getReports = (params = {}) =>
  api.get('/reports/', { params });

/**
 * Get today's attendance list.
 */
export const getTodayAttendance = () =>
  api.get('/reports/today');

/**
 * Get system-wide statistics.
 */
export const getStats = () =>
  api.get('/reports/stats');

/**
 * Get full attendance history for a single student.
 * @param {string} universityId
 */
export const getStudentAttendance = (universityId) =>
  api.get(`/reports/student/${universityId}`);

export default api;
