import axios from 'axios';

const API = axios.create({ baseURL: process.env.REACT_APP_API_URL || 'http://localhost:5000/api' });

API.interceptors.request.use(config => {
  const token = localStorage.getItem('token');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

API.interceptors.response.use(res => res, err => {
  if (err.response?.status === 401 && window.location.pathname !== '/login') {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    window.location.href = '/login';
  }
  return Promise.reject(err);
});

// Auth
export const loginAPI = d => API.post('/auth/login', d);
export const registerAPI = d => API.post('/auth/register', d);
export const sendOtpAPI = d => API.post('/auth/send-otp', d);
export const verifyRegisterAPI = d => API.post('/auth/verify-register', d);
export const forgotPasswordAPI = d => API.post('/auth/forgot-password', d);
export const changePasswordAPI = d => API.post('/auth/change-password', d);
export const getProfileAPI = () => API.get('/auth/profile');
export const getAllUsersAPI = p => API.get('/auth/users', { params: p });
export const createDoctorAccountAPI = d => API.post('/auth/create-doctor-account', d);

// Patient
export const createPatientAPI = d => API.post('/patients', d);
export const getAllPatientsAPI = p => API.get('/patients', { params: p });
export const getPatientAPI = id => API.get(`/patients/${id}`);
export const getPatientByUserIdAPI = uid => API.get(`/patients/user/${uid}`);
export const updatePatientAPI = (id, d) => API.put(`/patients/${id}`, d);
export const deletePatientAPI = id => API.delete(`/patients/${id}`);
export const addPrescriptionAPI = (id, d) => API.post(`/patients/${id}/prescription`, d);

// Doctor
export const createDoctorAPI = d => API.post('/doctors', d);
export const createDoctorFullAPI = d => API.post('/doctors/create-full', d);
export const getAllDoctorsAPI = p => API.get('/doctors', { params: p });
export const getDoctorAPI = id => API.get(`/doctors/${id}`);
export const getDoctorByUserIdAPI = uid => API.get(`/doctors/user/${uid}`);
export const updateDoctorAPI = (id, d) => API.put(`/doctors/${id}`, d);
export const deleteDoctorAPI = id => API.delete(`/doctors/${id}`);
export const getAvailableSlotsAPI = p => API.get('/doctors/available-slots', { params: p });

// Appointment
export const createAppointmentAPI = d => API.post('/appointments', d);
export const createWalkInAppointmentAPI = d => API.post('/appointments/walk-in', d);
export const getAllAppointmentsAPI = p => API.get('/appointments', { params: p });
export const getAppointmentAPI = id => API.get(`/appointments/${id}`);
export const updateAppointmentAPI = (id, d) => API.put(`/appointments/${id}`, d);
export const rescheduleAppointmentAPI = (id, d) => API.put(`/appointments/${id}/reschedule`, d);
export const deleteAppointmentAPI = id => API.delete(`/appointments/${id}`);

// Bill
export const createBillAPI = d => API.post('/bills', d);
export const getAllBillsAPI = p => API.get('/bills', { params: p });
export const getBillAPI = id => API.get(`/bills/${id}`);
export const updateBillAPI = (id, d) => API.put(`/bills/${id}`, d);
export const deleteBillAPI = id => API.delete(`/bills/${id}`);

// Payment (Razorpay)
export const createRazorpayOrderAPI = d => API.post('/bills/create-order', d);
export const verifyPaymentAPI = d => API.post('/bills/verify-payment', d);

// Reports
export const getDashboardStatsAPI = () => API.get('/reports/dashboard');
export const getReportDataAPI = p => API.get('/reports/data', { params: p });

// Emergency
export const getEmergencyContactsAPI = p => API.get('/emergency', { params: p });
export const createEmergencyContactAPI = d => API.post('/emergency', d);
export const updateEmergencyContactAPI = (id, d) => API.put(`/emergency/${id}`, d);
export const deleteEmergencyContactAPI = id => API.delete(`/emergency/${id}`);

export default API;