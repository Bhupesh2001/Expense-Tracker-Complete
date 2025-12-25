import React from 'react';
import Navbar from '../components/Navbar';
import SMSForm from '../components/SMSForm';
import ExpenseTable from '../components/ExpenseTable';

const DashboardPage = () => {
  return (
    <div className="min-h-screen bg-gray-50">
      <Navbar />
      <div className="container mx-auto px-4 py-8">
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-gray-800">Dashboard</h1>
          <p className="text-gray-600 mt-2">
            Manage your transactions and view your expenses
          </p>
        </div>
        
        <div className="space-y-6">
          <SMSForm />
          <ExpenseTable />
        </div>
      </div>
    </div>
  );
};

export default DashboardPage;