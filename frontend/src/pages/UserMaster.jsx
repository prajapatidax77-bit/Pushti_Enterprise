import React, { useState, useEffect } from 'react';
import ApiService from '../models/ApiService';
import { useApp } from '../context/AppContext';
import toast from 'react-hot-toast';
import {
  Users,
  UserPlus,
  Search,
  Edit2,
  Trash2,
  CheckCircle2,
  XCircle,
  UserX,
  X,
  RefreshCw,
  Lock,
  User as UserIcon
} from 'lucide-react';

const UserMaster = () => {
  const { user: currentUser } = useApp();
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');

  // Modal State
  const [modalOpen, setModalOpen] = useState(false);
  const [editId, setEditId] = useState(null);
  const [saving, setSaving] = useState(false);

  // Form State (First Name, Last Name, Username, Password, Active)
  const [formData, setFormData] = useState({
    firstName: '',
    lastName: '',
    username: '',
    password: '',
    active: true
  });

  // Delete Confirm State
  const [deleteModal, setDeleteModal] = useState({
    open: false,
    user: null,
    loading: false
  });

  // Fetch all users
  const fetchUsers = async () => {
    setLoading(true);
    try {
      const res = await ApiService.getUsers();
      if (res && res.data) {
        setUsers(res.data);
      }
    } catch (err) {
      console.error('Failed to load users:', err);
      toast.error('Failed to load users');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchUsers();
  }, []);

  // Open modal for new user
  const handleOpenAdd = () => {
    setEditId(null);
    setFormData({
      firstName: '',
      lastName: '',
      username: '',
      password: '',
      active: true
    });
    setModalOpen(true);
  };

  // Open modal for editing user
  const handleOpenEdit = (user) => {
    setEditId(user._id);
    setFormData({
      firstName: user.firstName || '',
      lastName: user.lastName || '',
      username: user.username || '',
      password: '', // Blank by default, only updated if entered
      active: user.active !== undefined ? user.active : true
    });
    setModalOpen(true);
  };

  // Save (Create or Update) User
  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!formData.firstName.trim()) {
      toast.error('First name is required');
      return;
    }
    if (!formData.username.trim()) {
      toast.error('Username is required');
      return;
    }
    if (!editId && !formData.password.trim()) {
      toast.error('Password is required for new user');
      return;
    }

    setSaving(true);
    try {
      if (editId) {
        // Update user
        const payload = {
          firstName: formData.firstName.trim(),
          lastName: formData.lastName.trim(),
          username: formData.username.trim().toLowerCase(),
          active: formData.active
        };
        if (formData.password.trim()) {
          payload.password = formData.password.trim();
        }

        const res = await ApiService.updateUser(editId, payload);
        if (res && res.success) {
          toast.success(res.message || 'User updated successfully');
          setModalOpen(false);
          fetchUsers();
        }
      } else {
        // Create user
        const payload = {
          firstName: formData.firstName.trim(),
          lastName: formData.lastName.trim(),
          username: formData.username.trim().toLowerCase(),
          password: formData.password.trim(),
          active: formData.active
        };

        const res = await ApiService.createUser(payload);
        if (res && res.success) {
          toast.success(res.message || 'User created successfully');
          setModalOpen(false);
          fetchUsers();
        }
      }
    } catch (err) {
      console.error('Error saving user:', err);
    } finally {
      setSaving(false);
    }
  };

  // Delete User Confirm
  const handleDeleteConfirm = async () => {
    if (!deleteModal.user) return;
    setDeleteModal(prev => ({ ...prev, loading: true }));
    try {
      const res = await ApiService.deleteUser(deleteModal.user._id);
      if (res && res.success) {
        toast.success(res.message || 'User deleted successfully');
        setDeleteModal({ open: false, user: null, loading: false });
        fetchUsers();
      }
    } catch (err) {
      console.error('Error deleting user:', err);
      setDeleteModal(prev => ({ ...prev, loading: false }));
    }
  };

  // Filter users by search term
  const filteredUsers = users.filter((u) => {
    const q = searchTerm.toLowerCase();
    const fullName = `${u.firstName || ''} ${u.lastName || ''}`.toLowerCase();
    const username = (u.username || '').toLowerCase();
    return fullName.includes(q) || username.includes(q);
  });

  return (
    <div className="space-y-4">
      {/* Top Banner / Breadcrumb */}
      <div className="bg-white rounded-lg shadow-sm border border-gray-200 px-5 py-4 flex flex-col md:flex-row md:items-center md:justify-between gap-3">
        <div className="flex items-center space-x-3">
          <div className="p-2.5 bg-[#EBF3FB] rounded-lg text-[#0A3D62]">
            <Users className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-lg font-bold text-[#0A3D62] tracking-tight">User Master</h1>
            <p className="text-xs text-gray-500">
              Manage system users (First Name, Last Name, Username, Password)
            </p>
          </div>
        </div>

        <div className="flex items-center space-x-2">
          <button
            onClick={fetchUsers}
            disabled={loading}
            title="Refresh list"
            className="p-2 border border-gray-200 rounded-lg text-gray-600 hover:bg-gray-50 transition cursor-pointer"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
          <button
            onClick={handleOpenAdd}
            className="flex items-center space-x-2 bg-[#0A3D62] hover:bg-[#082E4A] text-white px-4 py-2 rounded-lg text-xs font-bold tracking-wide shadow-sm transition cursor-pointer"
          >
            <UserPlus className="w-4 h-4" />
            <span>Add User</span>
          </button>
        </div>
      </div>

      {/* Stats Summary & Search Bar */}
      <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          {/* Search Box */}
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search by first name, last name or username..."
              className="w-full pl-9 pr-3 py-1.5 text-xs border border-gray-300 rounded-lg focus:ring-2 focus:ring-[#1976D2] focus:border-[#1976D2] outline-none"
            />
          </div>

          {/* Quick Metrics */}
          <div className="flex items-center space-x-4 text-xs">
            <div className="flex items-center space-x-1.5 text-gray-600">
              <span className="font-semibold text-gray-800">Total Users:</span>
              <span className="bg-blue-50 text-blue-700 font-bold px-2 py-0.5 rounded-full border border-blue-200">
                {users.length}
              </span>
            </div>
            <div className="flex items-center space-x-1.5 text-gray-600">
              <span className="font-semibold text-gray-800">Active:</span>
              <span className="bg-emerald-50 text-emerald-700 font-bold px-2 py-0.5 rounded-full border border-emerald-200">
                {users.filter(u => u.active !== false).length}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Users Table */}
      <div className="bg-white rounded-lg shadow-sm border border-gray-200 overflow-hidden">
        <div className="overflow-x-auto">
            <table className="w-full min-w-[620px] text-left text-xs border-collapse">
              <thead>
                <tr className="bg-[#F8FAFC] border-b border-gray-200 text-gray-700 font-bold uppercase text-[11px] tracking-wider">
                  <th className="py-3 px-4 w-12 text-center">#</th>
                  <th className="py-3 px-4">Name</th>
                  <th className="py-3 px-4">Username</th>
                  <th className="py-3 px-4 text-center">Status</th>
                  <th className="py-3 px-4">Created Date</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {loading ? (
                  <tr>
                    <td colSpan="6" className="py-12 text-center text-gray-400">
                      <div className="inline-flex items-center space-x-2">
                        <RefreshCw className="w-4 h-4 animate-spin text-[#0A3D62]" />
                        <span>Loading user directory...</span>
                      </div>
                    </td>
                  </tr>
                ) : filteredUsers.length === 0 ? (
                  <tr>
                    <td colSpan="6" className="py-12 text-center text-gray-400">
                      <UserX className="w-8 h-8 mx-auto text-gray-300 mb-2" />
                      <p className="font-medium text-gray-600">No users found</p>
                      <p className="text-[11px] text-gray-400 mt-0.5">
                        {searchTerm ? 'Try adjusting your search criteria' : 'Click "Add User" to create one'}
                      </p>
                    </td>
                  </tr>
                ) : (
                  filteredUsers.map((u, idx) => (
                    <tr key={u._id} className="hover:bg-blue-50/40 transition">
                      <td className="py-3 px-4 text-center font-mono text-gray-500 text-[11px]">
                        {idx + 1}
                      </td>
                      <td className="py-3 px-4">
                        <div className="flex items-center space-x-2.5">
                          <div className="w-7 h-7 rounded-full bg-[#EBF3FB] text-[#0A3D62] font-bold text-xs flex items-center justify-center border border-blue-200 flex-shrink-0">
                            {(u.firstName || u.name || 'U')[0].toUpperCase()}
                          </div>
                          <span className="font-semibold text-gray-800">
                            {[u.firstName, u.lastName].filter(Boolean).join(' ') || u.name || '-'}
                          </span>
                        </div>
                      </td>
                      <td className="py-3 px-4">
                        <span className="font-mono text-xs font-bold text-[#0A3D62] bg-sky-50 px-2 py-0.5 rounded border border-sky-200">
                          @{u.username}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-center">
                        {u.active !== false ? (
                          <span className="inline-flex items-center space-x-1 text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-full text-[11px] font-medium">
                            <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                            <span>Active</span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center space-x-1 text-gray-500 bg-gray-100 border border-gray-200 px-2 py-0.5 rounded-full text-[11px] font-medium">
                            <XCircle className="w-3 h-3 text-gray-400" />
                            <span>Inactive</span>
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-gray-500 text-[11px]">
                        {u.createdAt ? new Date(u.createdAt).toLocaleDateString('en-GB') : '-'}
                      </td>
                      <td className="py-3 px-4 text-right">
                        <div className="inline-flex items-center space-x-1">
                          <button
                            onClick={() => handleOpenEdit(u)}
                            title="Edit User"
                            className="p-1.5 rounded hover:bg-blue-100 text-[#1976D2] transition cursor-pointer"
                          >
                            <Edit2 className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => setDeleteModal({ open: true, user: u, loading: false })}
                            title="Delete User"
                            disabled={users.length <= 1}
                            className="p-1.5 rounded hover:bg-red-100 text-red-600 transition cursor-pointer disabled:opacity-30 disabled:hover:bg-transparent"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
        </div>
      </div>

      {/* Add / Edit User Modal */}
      {modalOpen && (
            <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-3 sm:p-4 select-none">
              <div className="bg-white rounded-xl shadow-2xl border border-gray-200 w-full max-w-lg max-h-[95vh] flex flex-col overflow-hidden animate-in fade-in zoom-in duration-150">
                {/* Modal Header */}
                  <div className="bg-[#0A3D62] text-white px-5 py-4 flex items-center justify-between flex-shrink-0">
                    <div className="flex items-center space-x-2">
                      <UserIcon className="w-5 h-5 text-sky-400" />
                      <h3 className="font-bold text-sm tracking-wide">
                        {editId ? `Edit User: @${formData.username}` : 'Add New User'}
                      </h3>
                    </div>
                    <button
                      onClick={() => setModalOpen(false)}
                      className="text-gray-300 hover:text-white transition cursor-pointer"
                    >
                      <X className="w-5 h-5" />
                    </button>
                  </div>

                  {/* Modal Form */}
                      <form onSubmit={handleSubmit} className="p-4 sm:p-5 space-y-4 overflow-y-auto flex-1">
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          {/* First Name */}
                          <div>
                            <label className="block text-xs font-semibold text-gray-700 mb-1">
                              First Name <span className="text-red-500">*</span>
                            </label>
                            <input
                              type="text"
                              required
                              autoFocus
                              value={formData.firstName}
                              onChange={(e) => setFormData({ ...formData, firstName: e.target.value })}
                              placeholder="e.g. Ramesh"
                              className="w-full px-3 py-1.5 text-xs border border-gray-300 rounded-lg focus:ring-2 focus:ring-[#1976D2] focus:border-[#1976D2] outline-none"
                            />
                          </div>

                          {/* Last Name */}
                          <div>
                            <label className="block text-xs font-semibold text-gray-700 mb-1">
                              Last Name
                            </label>
                            <input
                              type="text"
                              value={formData.lastName}
                              onChange={(e) => setFormData({ ...formData, lastName: e.target.value })}
                              placeholder="e.g. Patel"
                              className="w-full px-3 py-1.5 text-xs border border-gray-300 rounded-lg focus:ring-2 focus:ring-[#1976D2] focus:border-[#1976D2] outline-none"
                            />
                          </div>
                        </div>

                        {/* Username */}
                        <div>
                          <label className="block text-xs font-semibold text-gray-700 mb-1">
                            Username <span className="text-red-500">*</span>
                          </label>
                          <div className="relative">
                            <span className="absolute inset-y-0 left-0 pl-3 flex items-center text-gray-400 font-mono text-xs">
                              @
                            </span>
                            <input
                              type="text"
                              required
                              value={formData.username}
                              onChange={(e) =>
                                setFormData({ ...formData, username: e.target.value.toLowerCase().replace(/\s+/g, '') })
                              }
                              placeholder="e.g. ramesh"
                              className="w-full pl-7 pr-3 py-1.5 text-xs font-mono border border-gray-300 rounded-lg focus:ring-2 focus:ring-[#1976D2] focus:border-[#1976D2] outline-none"
                            />
                          </div>
                          <p className="text-[10px] text-gray-400 mt-0.5">
                            Unique identifier used for logging into the system.
                          </p>
                        </div>

                        {/* Password */}
                        <div>
                          <label className="block text-xs font-semibold text-gray-700 mb-1">
                            Password {editId ? <span className="text-gray-400 font-normal">(Leave blank to keep unchanged)</span> : <span className="text-red-500">*</span>}
                          </label>
                          <div className="relative">
                            <div className="absolute inset-y-0 left-0 pl-3 flex items-center text-gray-400 pointer-events-none">
                              <Lock className="w-3.5 h-3.5" />
                            </div>
                            <input
                              type="text"
                              required={!editId}
                              value={formData.password}
                              onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                              placeholder={editId ? 'Enter new password only if changing' : 'Enter login password'}
                              className="w-full pl-8 pr-3 py-1.5 text-xs border border-gray-300 rounded-lg focus:ring-2 focus:ring-[#1976D2] focus:border-[#1976D2] outline-none font-mono"
                            />
                          </div>
                        </div>

                        {/* Active Status */}
                        <div className="pt-1">
                          <label className="block text-xs font-semibold text-gray-700 mb-1">
                            Account Status
                          </label>
                          <div className="flex items-center h-8">
                            <label className="inline-flex items-center space-x-2 cursor-pointer">
                              <input
                                type="checkbox"
                                checked={formData.active}
                                onChange={(e) => setFormData({ ...formData, active: e.target.checked })}
                                className="rounded border-gray-300 text-[#0A3D62] focus:ring-[#0A3D62] h-4 w-4"
                              />
                              <span className="text-xs text-gray-700 font-medium">Active Account</span>
                            </label>
                          </div>
                        </div>

                        {/* Modal Buttons */}
                          <div className="flex flex-col-reverse sm:flex-row sm:items-center sm:justify-end gap-2 pt-4 border-t border-gray-100 flex-shrink-0">
                            <button
                              type="button"
                              onClick={() => setModalOpen(false)}
                              className="w-full sm:w-auto px-4 py-2 sm:py-1.5 rounded-lg border border-gray-300 text-xs font-semibold text-gray-700 hover:bg-gray-50 transition cursor-pointer text-center"
                            >
                              Cancel
                            </button>
                            <button
                              type="submit"
                              disabled={saving}
                              className="w-full sm:w-auto px-5 py-2 sm:py-1.5 rounded-lg bg-[#0A3D62] hover:bg-[#082E4A] text-white text-xs font-bold tracking-wide shadow-sm transition disabled:opacity-60 cursor-pointer flex items-center justify-center space-x-1.5"
                            >
                              {saving ? (
                                <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                              ) : (
                                <span>{editId ? 'Save Changes' : 'Create User'}</span>
                              )}
                            </button>
                          </div>
                      </form>
                    </div>
                </div>
        )}

                {/* Delete Confirmation Modal */}
                {deleteModal.open && deleteModal.user && (
                  <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4 select-none">
                    <div className="bg-white rounded-xl shadow-2xl border border-gray-200 w-full max-w-sm overflow-hidden p-5 space-y-4">
                      <div className="flex items-center space-x-3 text-red-600">
                        <div className="p-2 bg-red-100 rounded-full">
                          <Trash2 className="w-5 h-5 text-red-600" />
                        </div>
                        <h3 className="font-bold text-sm text-gray-900">Delete User</h3>
                      </div>

                      <p className="text-xs text-gray-600 leading-relaxed">
                        Are you sure you want to delete user{' '}
                        <strong className="text-gray-900">@{deleteModal.user.username}</strong> ({deleteModal.user.firstName}{' '}
                        {deleteModal.user.lastName})? This action cannot be undone.
                      </p>

                      <div className="flex items-center justify-end space-x-2 pt-2">
                        <button
                          type="button"
                          onClick={() => setDeleteModal({ open: false, user: null, loading: false })}
                          className="px-3.5 py-1.5 rounded-lg border border-gray-300 text-xs font-semibold text-gray-700 hover:bg-gray-50 transition cursor-pointer"
                        >
                          Cancel
                        </button>
                        <button
                          type="button"
                          disabled={deleteModal.loading}
                          onClick={handleDeleteConfirm}
                          className="px-4 py-1.5 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-bold tracking-wide shadow-sm transition disabled:opacity-60 cursor-pointer"
                        >
                          {deleteModal.loading ? 'Deleting...' : 'Delete'}
                        </button>
                      </div>
                    </div>
                  </div>
                )}
              </div>
              );
};

              export default UserMaster;
