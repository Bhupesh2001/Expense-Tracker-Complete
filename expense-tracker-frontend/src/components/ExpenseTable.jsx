import React, { useState, useEffect } from 'react';
import expenseService from '../services/expenseService';

const ExpenseTable = () => {
  const [expenses, setExpenses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    fetchExpenses();
  }, []);

  const fetchExpenses = async () => {
    try {
      const data = await expenseService.getExpenses();
      setExpenses(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to fetch expenses');
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="bg-white rounded-lg shadow-md p-6">
        <div className="text-center py-8 text-gray-600">
          Loading expenses...
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="bg-white rounded-lg shadow-md p-6">
        <div className="bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded">
          ❌ {error}
        </div>
      </div>
    );
  }

  return (
    <div className="bg-white rounded-lg shadow-md p-6">
      <div className="flex justify-between items-center mb-4">
        <h2 className="text-2xl font-bold text-gray-800">💳 My Expenses</h2>
        <button
          onClick={fetchExpenses}
          className="bg-indigo-600 text-white px-4 py-2 rounded hover:bg-indigo-700 transition-colors text-sm"
        >
          Refresh
        </button>
      </div>
      
      {expenses.length === 0 ? (
        <div className="text-center py-8 text-gray-500">
          <p className="text-lg">No expenses found</p>
          <p className="text-sm mt-2">Start by parsing your transaction SMS above</p>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="bg-gray-100 border-b">
                <th className="px-4 py-3 text-left text-sm font-semibold text-gray-700">
                  Date
                </th>
                <th className="px-4 py-3 text-left text-sm font-semibold text-gray-700">
                  Merchant
                </th>
                <th className="px-4 py-3 text-right text-sm font-semibold text-gray-700">
                  Amount
                </th>
                <th className="px-4 py-3 text-left text-sm font-semibold text-gray-700">
                  Currency
                </th>
              </tr>
            </thead>
            <tbody>
              {expenses.map((expense, index) => (
                <tr key={index} className="border-b hover:bg-gray-50 transition-colors">
                  <td className="px-4 py-3 text-gray-800">
                    {expense.created_at 
                      ? new Date(expense.created_at).toLocaleDateString('en-US', {
                          year: 'numeric',
                          month: 'short',
                          day: 'numeric'
                        })
                      : 'N/A'}
                  </td>
                  <td className="px-4 py-3 text-gray-800">
                    {expense.merchant || 'Unknown'}
                  </td>
                  <td className="px-4 py-3 text-right font-semibold text-gray-900">
                    {expense.amount ? expense.amount.toFixed(2) : '0.00'}
                  </td>
                  <td className="px-4 py-3 text-gray-800">
                    {expense.currency || 'INR'}
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="bg-gray-50 font-semibold">
                <td colSpan="2" className="px-4 py-3 text-right">
                  Total:
                </td>
                <td className="px-4 py-3 text-right text-lg">
                  {expenses.reduce((sum, exp) => sum + (exp.amount || 0), 0).toFixed(2)}
                </td>
                <td className="px-4 py-3">
                  {expenses[0]?.currency || 'INR'}
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
      )}
    </div>
  );
};

export default ExpenseTable;