import React, { useEffect, useState } from 'react';
import Navbar from '../components/Navbar';
import api from '../api/axios';
import { useAuth } from '../context/authContextValue';

const ROLE_OPTIONS = ['user', 'startup', 'investor', 'admin'];

const AdminDashboard = () => {
  const { user: currentUser } = useAuth();
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [updatingId, setUpdatingId] = useState(null);

  const fetchUsers = async () => {
    setLoading(true);
    setError('');
    try {
      const { data } = await api.get('/auth/users');
      setUsers(data.users || []);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load users');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchUsers();
  }, []);

  const handleRoleChange = async (userId, newRole) => {
    setUpdatingId(userId);
    setError('');
    try {
      const { data } = await api.patch(`/auth/users/${userId}/role`, { role: newRole });
      setUsers((prev) => prev.map((u) => (u._id === userId ? data.user : u)));
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to update role');
    } finally {
      setUpdatingId(null);
    }
  };

  const handleToggleActive = async (targetUser) => {
    setUpdatingId(targetUser._id);
    setError('');
    try {
      const { data } = await api.patch(`/auth/users/${targetUser._id}/role`, {
        isActive: !targetUser.isActive,
      });
      setUsers((prev) => prev.map((u) => (u._id === targetUser._id ? data.user : u)));
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to update user status');
    } finally {
      setUpdatingId(null);
    }
  };

  return (
    <div className="relative min-h-screen w-full overflow-hidden text-white flex flex-col bg-gradient-to-br from-purple-900 via-indigo-900 to-black">
      <div className="absolute inset-0 bg-[url('/src/assets/bgImage.svg')] bg-repeat-y bg-cover bg-center blur-sm brightness-75"></div>
      <div className="relative z-10 flex-1 w-full">
        <Navbar userType="admin" />
        <main className="max-w-6xl mx-auto px-6 py-10">
          <div className="mb-8">
            <h1 className="text-3xl font-bold">Admin User Management</h1>
            <p className="text-gray-300 mt-1">
              Signed in as {currentUser?.fullName} ({currentUser?.email})
            </p>
          </div>

          {error && (
            <div className="mb-4 p-3 bg-red-500/20 border border-red-400 text-red-200 rounded-lg text-sm">
              {error}
            </div>
          )}

          <div className="bg-white/10 backdrop-blur-md border border-gray-600 rounded-xl overflow-hidden shadow-lg">
            {loading ? (
              <div className="p-8 text-center text-gray-300">Loading users...</div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-gray-600 bg-black/30 text-sm text-gray-300">
                      <th className="p-4">Name</th>
                      <th className="p-4">Email</th>
                      <th className="p-4">Provider</th>
                      <th className="p-4">Role</th>
                      <th className="p-4">Status</th>
                      <th className="p-4">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {users.map((item) => {
                      const isSelf = item._id === currentUser?._id;
                      return (
                        <tr key={item._id} className="border-b border-gray-700/60 text-sm">
                          <td className="p-4 font-medium">{item.fullName}</td>
                          <td className="p-4 text-gray-300">{item.email}</td>
                          <td className="p-4 capitalize text-gray-300">{item.authProvider}</td>
                          <td className="p-4">
                            <select
                              value={item.role}
                              disabled={isSelf || updatingId === item._id}
                              onChange={(e) => handleRoleChange(item._id, e.target.value)}
                              className="p-1.5 rounded bg-indigo-950 border border-gray-500 text-white disabled:opacity-60"
                            >
                              {ROLE_OPTIONS.map((roleOption) => (
                                <option key={roleOption} value={roleOption}>
                                  {roleOption}
                                </option>
                              ))}
                            </select>
                          </td>
                          <td className="p-4">
                            <span
                              className={`px-2 py-1 rounded text-xs ${
                                item.isActive
                                  ? 'bg-emerald-500/20 text-emerald-300'
                                  : 'bg-red-500/20 text-red-300'
                              }`}
                            >
                              {item.isActive ? 'Active' : 'Inactive'}
                            </span>
                          </td>
                          <td className="p-4">
                            <button
                              type="button"
                              disabled={isSelf || updatingId === item._id}
                              onClick={() => handleToggleActive(item)}
                              className="px-3 py-1 rounded bg-purple-600 hover:bg-purple-500 disabled:opacity-50 text-xs"
                            >
                              {item.isActive ? 'Deactivate' : 'Activate'}
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </main>
      </div>
    </div>
  );
};

export default AdminDashboard;
