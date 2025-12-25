import apiClient from './api';

const userService = {
  /**
   * Get all users (Admin only)
   */
  getAllUsers: async () => {
    const response = await apiClient.get('/api/users');
    return response.data;
  },

  /**
   * Get user by ID
   */
  getUserById: async (userId) => {
    const response = await apiClient.get(`/api/users/${userId}`);
    return response.data;
  },

  /**
   * Get user by username
   */
  getUserByUsername: async (username) => {
    const response = await apiClient.get(`/api/users/username/${username}`);
    return response.data;
  },
};

export default userService;