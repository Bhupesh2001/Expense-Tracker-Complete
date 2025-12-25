import React, { useState, useEffect } from 'react';
import Navbar from '../components/Navbar';
import authService from '../services/authService';

const ProfilePage = () => {
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    fetchProfile();
  }, []);

  const fetchProfile = async () => {
    try {
      const data = await authService.getUserProfile();
      setProfile(data);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to fetch profile');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gray-50">
      <Navbar />
      <div className="container mx-auto px-4 py-8">
        <h1 className="text-3xl font-bold mb-8 text-gray-800">My Profile</h1>
        
        {loading && (
          <div className="text-center py-8">
            <div className="text-xl text-gray-600">Loading profile...</div>
          </div>
        )}
        
        {error && (
          <div className="bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded">
            ❌ {error}
          </div>
        )}

        {profile && (
          <div className="bg-white rounded-lg shadow-md p-6 max-w-3xl">
            <div className="grid md:grid-cols-2 gap-6">
              <div className="border-b pb-4">
                <span className="block text-sm font-semibold text-gray-600 mb-1">
                  User ID
                </span>
                <p className="text-lg text-gray-900">{profile.id}</p>
              </div>
              
              <div className="border-b pb-4">
                <span className="block text-sm font-semibold text-gray-600 mb-1">
                  Username
                </span>
                <p className="text-lg text-gray-900">{profile.username}</p>
              </div>
              
              <div className="border-b pb-4">
                <span className="block text-sm font-semibold text-gray-600 mb-1">
                  Email
                </span>
                <p className="text-lg text-gray-900">{profile.email}</p>
              </div>
              
              <div className="border-b pb-4">
                <span className="block text-sm font-semibold text-gray-600 mb-1">
                  Role
                </span>
                <p className="text-lg">
                  <span className={`px-3 py-1 rounded-full text-sm font-semibold ${
                    profile.role === 'ROLE_ADMIN' 
                      ? 'bg-purple-100 text-purple-800' 
                      : 'bg-blue-100 text-blue-800'
                  }`}>
                    {profile.role}
                  </span>
                </p>
              </div>

              {profile.firstName && (
                <div className="border-b pb-4">
                  <span className="block text-sm font-semibold text-gray-600 mb-1">
                    First Name
                  </span>
                  <p className="text-lg text-gray-900">{profile.firstName}</p>
                </div>
              )}

              {profile.lastName && (
                <div className="border-b pb-4">
                  <span className="block text-sm font-semibold text-gray-600 mb-1">
                    Last Name
                  </span>
                  <p className="text-lg text-gray-900">{profile.lastName}</p>
                </div>
              )}

              {profile.phoneNumber && (
                <div className="border-b pb-4">
                  <span className="block text-sm font-semibold text-gray-600 mb-1">
                    Phone Number
                  </span>
                  <p className="text-lg text-gray-900">{profile.phoneNumber}</p>
                </div>
              )}

              {profile.city && (
                <div className="border-b pb-4">
                  <span className="block text-sm font-semibold text-gray-600 mb-1">
                    City
                  </span>
                  <p className="text-lg text-gray-900">{profile.city}</p>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default ProfilePage;