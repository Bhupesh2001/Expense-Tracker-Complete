import apiClient from './api';

const authService = {
  /**
   * Register a new user
   */
  register: async (userData) => {
    const response = await apiClient.post('/api/auth/register', userData);
    return response.data;
  },

  /**
   * Login user with username and password
   */
  login: async (username, password) => {
    const response = await apiClient.post('/api/auth/login', {
      username,
      password,
    });
    return response.data;
  },

  /**
   * Get current user profile
   */
  getUserProfile: async () => {
    const response = await apiClient.get('/api/user/me');
    return response.data;
  },

  /**
   * Refresh access token
   */
  refreshToken: async (refreshToken) => {
    const response = await apiClient.post('/api/auth/refresh', {
      refreshToken,
    });
    return response.data;
  },
};

export default authService;