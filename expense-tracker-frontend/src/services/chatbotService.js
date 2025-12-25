import apiClient from './api';

const chatbotService = {
  /**
   * Parse transaction SMS text using AI
   */
  parseTransaction: async (smsText) => {
    const response = await apiClient.post('/api/ai/gemini/generate', {
      prompt: smsText,
    });
    return response.data;
  },
};

export default chatbotService;