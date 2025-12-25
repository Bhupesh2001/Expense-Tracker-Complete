import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';

const Navbar = () => {
  const { user, logout, isAdmin } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <nav className="bg-indigo-600 text-white shadow-lg">
      <div className="container mx-auto px-4 py-4">
        <div className="flex justify-between items-center">
          <div className="flex items-center space-x-6">
            <Link to="/dashboard" className="text-xl font-bold hover:text-indigo-200">
              💰 Expense Tracker
            </Link>
            <Link 
              to="/dashboard" 
              className="hover:text-indigo-200 transition-colors"
            >
              Dashboard
            </Link>
            <Link 
              to="/profile" 
              className="hover:text-indigo-200 transition-colors"
            >
              Profile
            </Link>
            {isAdmin() && (
              <Link 
                to="/admin" 
                className="hover:text-indigo-200 transition-colors"
              >
                Admin
              </Link>
            )}
          </div>
          <div className="flex items-center space-x-4">
            <span className="text-sm bg-indigo-500 px-3 py-1 rounded-full">
              👤 {user?.username}
            </span>
            <button
              onClick={handleLogout}
              className="bg-indigo-500 hover:bg-indigo-700 px-4 py-2 rounded transition-colors"
            >
              Logout
            </button>
          </div>
        </div>
      </div>
    </nav>
  );
};

export default Navbar;