import React, { useState } from 'react';
import chatbotService from '../services/chatbotService';

const SMSForm = () => {
  const [smsText, setSmsText] = useState('');
  const [parsedData, setParsedData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    setParsedData(null);
    
    try {
      const data = await chatbotService.parseTransaction(smsText);
      setParsedData(data);
      setSmsText(''); // Clear form on success
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to parse SMS. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="bg-white rounded-lg shadow-md p-6">
      <h2 className="text-2xl font-bold mb-4 text-gray-800">
        📱 Enter Transaction SMS
      </h2>
      
      <form onSubmit={handleSubmit}>
        <textarea
          value={smsText}
          onChange={(e) => setSmsText(e.target.value)}
          placeholder="Paste your transaction SMS here...&#10;&#10;Example: Alert: You've spent INR 450.00 at AMAZON.IN on 2024-06-25 14:30:22. Avl Bal: INR 12,345.67."
          className="w-full border border-gray-300 rounded-lg p-3 h-32 focus:ring-2 focus:ring-indigo-500 focus:border-transparent resize-none"
          required
        />
        
        <button
          type="submit"
          disabled={loading}
          className="mt-4 bg-indigo-600 text-white px-6 py-2 rounded-lg hover:bg-indigo-700 disabled:bg-gray-400 disabled:cursor-not-allowed transition-colors font-semibold"
        >
          {loading ? 'Processing...' : 'Parse Transaction'}
        </button>
      </form>

      {error && (
        <div className="mt-4 bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded">
          ❌ {error}
        </div>
      )}

      {parsedData && (
        <div className="mt-6 bg-green-50 border border-green-200 rounded-lg p-4">
          <h3 className="text-lg font-semibold text-green-800 mb-3">
            ✅ Transaction Parsed Successfully
          </h3>
          <div className="grid grid-cols-2 gap-4">
            <div className="bg-white p-3 rounded">
              <span className="text-sm text-gray-600">Amount</span>
              <p className="text-lg font-bold text-gray-900">
                {parsedData.currency} {parsedData.amount?.toFixed(2)}
              </p>
            </div>
            <div className="bg-white p-3 rounded">
              <span className="text-sm text-gray-600">Merchant</span>
              <p className="text-lg font-bold text-gray-900">
                {parsedData.merchant}
              </p>
            </div>
            <div className="bg-white p-3 rounded">
              <span className="text-sm text-gray-600">User</span>
              <p className="text-lg font-bold text-gray-900">
                {parsedData.user_name}
              </p>
            </div>
            <div className="bg-white p-3 rounded">
              <span className="text-sm text-gray-600">Date</span>
              <p className="text-lg font-bold text-gray-900">
                {new Date(parsedData.created_at).toLocaleDateString()}
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default SMSForm;