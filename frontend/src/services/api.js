// API instances for each microservice
import axios from 'axios';

const getToken = () => localStorage.getItem('token');

export const userAPI = axios.create({ baseURL: '/api/users' });
export const movieAPI = axios.create({ baseURL: '/api/movies' });
export const bookingAPI = axios.create({ baseURL: '/api/bookings' });

// Attach token interceptor to booking API
bookingAPI.interceptors.request.use((config) => {
    const token = getToken();
    if (token) config.headers.Authorization = `Bearer ${token}`;
    return config;
});

export default { userAPI, movieAPI, bookingAPI };
