import apiClient from './api';

const expenseService = {
  /**
   * Get all expenses for logged-in user
   * User ID is automatically extracted from JWT by gateway
   */
  getExpenses: async () => {
    const response = await apiClient.get('/expense/v1/getExpense');
    return response.data;
  },
};

export default expenseService;