import React, { useState, useEffect } from 'react';
import { useApp } from '../context/AppContext';
import ApiService from '../models/ApiService';
import toast from 'react-hot-toast';
import {
  Building2,
  Save,
  RotateCcw,
  Mail,
  Phone,
  Globe,
  MapPin,
  HelpCircle
} from 'lucide-react';

const ProfileMaster = () => {
  const { setCompany: setGlobalCompany } = useApp();

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  // Profile General & Contact State
  const [formData, setFormData] = useState({
    companyName: 'Pushti Enterprise',
    legalName: '',
    address: 'near Tirupati market, Slock complex , Sidhpur',
    city: 'Sidhpur',
    state: 'Gujarat',
    country: 'India',
    pincode: '384151',
    mobileNumber: '+91 9898329232',
    alternatePhone: '',
    email: 'pushtienterprise@gmail.com',
    website: ''
  });

  // Fetch Company Profile
  const fetchProfile = async () => {
    try {
      setLoading(true);
      const res = await ApiService.getProfile();
      if (res && res.data) {
        const d = res.data;
        setFormData({
          companyName: d.companyName || '',
          legalName: d.legalName || '',
          address: d.address || '',
          city: d.city || '',
          state: d.state || 'Gujarat',
          country: d.country || 'India',
          pincode: d.pincode || '',
          mobileNumber: d.mobileNumber || '',
          alternatePhone: d.alternatePhone || '',
          email: d.email || '',
          website: d.website || ''
        });
      }
    } catch (err) {
      console.error('Error fetching profile:', err);
      toast.error('Failed to load profile details');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchProfile();
  }, []);

  // Keyboard shortcut Ctrl+S
  useEffect(() => {
    const handleKeyDown = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        handleSaveGeneral();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
}, [formData]);

const handleChange = (e) => {
  const { name, value } = e.target;
  setFormData((prev) => ({ ...prev, [name]: value }));
};

// Save General Profile
const handleSaveGeneral = async (e) => {
  if (e) e.preventDefault();
  if (!formData.companyName.trim()) {
    toast.error('Company Name is required');
    return;
  }

  try {
    setSaving(true);
    const res = await ApiService.createOrUpdateProfile(formData);
    if (res && res.success) {
      toast.success('Company profile updated successfully!');
      if (res.data) {
        setGlobalCompany(res.data);
      }
    } else {
      toast.success('Profile saved successfully');
    }
  } catch (err) {
    console.error('Save failed:', err);
    toast.error('Failed to save Company profile');
  } finally {
    setSaving(false);
  }
};

if (loading) {
  return (
    <div className="flex items-center justify-center min-h-[60vh] text-gray-500 font-sans">
      <div className="flex flex-col items-center space-y-3">
        <div className="w-8 h-8 border-4 border-[#0A3D62] border-t-transparent rounded-full animate-spin"></div>
        <p className="text-sm font-semibold">Loading Profile Master...</p>
      </div>
    </div>
  );
}

return (
    <div className="p-4 max-w-5xl mx-auto font-sans select-none pb-12">
      {/* Top Banner */}
      <div className="bg-[#0A3D62] text-white p-4 rounded-t-lg shadow flex flex-col md:flex-row md:items-center md:justify-between gap-3 border-b-2 border-yellow-500">
        <div className="flex items-center space-x-3">
          <div className="p-2.5 bg-[#082D49] rounded-lg border border-[#144A73]">
            <Building2 className="w-6 h-6 text-yellow-400" />
          </div>
          <div>
            <div className="flex items-center space-x-2">
              <h1 className="text-lg font-bold tracking-wide">Company / Profile Master</h1>
              <span className="px-2 py-0.5 text-[10px] uppercase font-bold bg-yellow-400 text-gray-900 rounded">
                Tally Prime ERP
              </span>
            </div>
            <p className="text-xs text-sky-200">
              Manage organization identity, location address, and communication details
            </p>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex items-center space-x-2">
          <button
            type="button"
            onClick={fetchProfile}
            disabled={saving}
            className="flex items-center space-x-1.5 px-3 py-1.5 bg-[#0c4773] hover:bg-[#145a90] text-sky-100 rounded text-xs font-semibold transition"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset</span>
          </button>
          <button
            type="button"
            onClick={handleSaveGeneral}
            disabled={saving}
            className="flex items-center space-x-1.5 px-4 py-1.5 bg-yellow-500 hover:bg-yellow-400 text-gray-900 rounded text-xs font-bold shadow transition disabled:opacity-50"
          >
            <Save className="w-4 h-4" />
            <span>{saving ? 'Saving...' : 'Save Profile (Ctrl+S)'}</span>
          </button>
        </div>
      </div>

      {/* Main Content Area */}
      <div className="bg-white border-x border-b border-[#D6D6D6] p-6 rounded-b-lg shadow-sm">
                <form onSubmit={handleSaveGeneral} className="space-y-6">
                  {/* Identity Card */}
                  <div className="border border-gray-200 rounded-lg p-5 bg-gray-50/50">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-gray-700 mb-4 flex items-center space-x-2">
                      <Building2 className="w-4 h-4 text-[#0A3D62]" />
                      <span>Organization Identity</span>
                    </h3>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                      <div>
                        <label className="block text-gray-700 font-semibold mb-1">
                          Company Name <span className="text-red-500">*</span>
                        </label>
                        <input
                          type="text"
                          name="companyName"
                          value={formData.companyName}
                          onChange={handleChange}
                          required
                          placeholder="e.g. Pushti Enterprise"
                          className="w-full px-3 py-2 border border-gray-300 rounded font-semibold text-gray-900 focus:outline-none focus:border-[#0A3D62] focus:ring-1 focus:ring-[#0A3D62]"
                        />
                      </div>

                        <div>
                          <label className="block text-gray-700 font-semibold mb-1">
                            Legal / Trade Name (Optional)
                          </label>
                          <input
                            type="text"
                            name="legalName"
                            value={formData.legalName}
                            onChange={handleChange}
                            placeholder="e.g. Pushti Enterprise Pvt. Ltd."
                            className="w-full px-3 py-2 border border-gray-300 rounded text-gray-800 focus:outline-none focus:border-[#0A3D62]"
                          />
                        </div>
                      </div>
                    </div>

                        {/* Address Card */}
                        <div className="border border-gray-200 rounded-lg p-5 bg-gray-50/50">
                          <h3 className="text-xs font-bold uppercase tracking-wider text-gray-700 mb-4 flex items-center space-x-2">
                            <MapPin className="w-4 h-4 text-[#0A3D62]" />
                            <span>Address & Location</span>
                          </h3>
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                            <div className="md:col-span-2">
                              <label className="block text-gray-700 font-semibold mb-1">
                                Street Address / Premises
                              </label>
                              <input
                                type="text"
                                name="address"
                                value={formData.address}
                                onChange={handleChange}
                                placeholder="e.g. near Tirupati market, Slock complex , Sidhpur"
                                className="w-full px-3 py-2 border border-gray-300 rounded text-gray-800 focus:outline-none focus:border-[#0A3D62]"
                              />
                            </div>

                              <div>
                                <label className="block text-gray-700 font-semibold mb-1">City</label>
                                <input
                                  type="text"
                                  name="city"
                                  value={formData.city}
                                  onChange={handleChange}
                                  placeholder="e.g. Sidhpur"
                                  className="w-full px-3 py-2 border border-gray-300 rounded text-gray-800 focus:outline-none focus:border-[#0A3D62]"
                                />
                              </div>

                                <div>
                                  <label className="block text-gray-700 font-semibold mb-1">State</label>
                                  <input
                                    type="text"
                                    name="state"
                                    value={formData.state}
                                    onChange={handleChange}
                                    placeholder="e.g. Gujarat"
                                    className="w-full px-3 py-2 border border-gray-300 rounded text-gray-800 focus:outline-none focus:border-[#0A3D62]"
                                  />
                                </div>

                                  <div>
                                    <label className="block text-gray-700 font-semibold mb-1">Pincode</label>
                                    <input
                                      type="text"
                                      name="pincode"
                                      value={formData.pincode}
                                      onChange={handleChange}
                                      placeholder="e.g. 384151"
                                      className="w-full px-3 py-2 border border-gray-300 rounded font-mono text-gray-800 focus:outline-none focus:border-[#0A3D62]"
                                    />
                                  </div>

                                    <div>
                                      <label className="block text-gray-700 font-semibold mb-1">Country</label>
                                      <input
                                        type="text"
                                        name="country"
                                        value={formData.country}
                                        onChange={handleChange}
                                        placeholder="e.g. India"
                                        className="w-full px-3 py-2 border border-gray-300 rounded text-gray-800 focus:outline-none focus:border-[#0A3D62]"
                                      />
                                    </div>
                                  </div>
                                </div>

                                    {/* Contact Details Card */}
                                    <div className="border border-gray-200 rounded-lg p-5 bg-gray-50/50">
                                      <h3 className="text-xs font-bold uppercase tracking-wider text-gray-700 mb-4 flex items-center space-x-2">
                                        <Phone className="w-4 h-4 text-[#0A3D62]" />
                                        <span>Contact Details</span>
                                      </h3>
                                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                                        <div>
                                          <label className="block text-gray-700 font-semibold mb-1">
                                            Phone / Mobile Number <span className="text-red-500">*</span>
                                          </label>
                                          <input
                                            type="text"
                                            name="mobileNumber"
                                            value={formData.mobileNumber}
                                            onChange={handleChange}
                                            required
                                            placeholder="+91 9898329232"
                                            className="w-full px-3 py-2 border border-gray-300 rounded text-gray-800 focus:outline-none focus:border-[#0A3D62]"
                                          />
                                        </div>

                                        <div>
                                          <label className="block text-gray-700 font-semibold mb-1">
                                            Alternate Phone (Optional)
                                          </label>
                                          <input
                                            type="text"
                                            name="alternatePhone"
                                            value={formData.alternatePhone}
                                            onChange={handleChange}
                                            placeholder="Office landline or secondary number"
                                            className="w-full px-3 py-2 border border-gray-300 rounded text-gray-800 focus:outline-none focus:border-[#0A3D62]"
                                          />
                                        </div>

                                        <div>
                                          <label className="block text-gray-700 font-semibold mb-1">
                                            Email Address <span className="text-red-500">*</span>
                                          </label>
                                          <input
                                            type="email"
                                            name="email"
                                            value={formData.email}
                                            onChange={handleChange}
                                            required
                                            placeholder="pushtienterprise@gmail.com"
                                            className="w-full px-3 py-2 border border-gray-300 rounded text-gray-800 focus:outline-none focus:border-[#0A3D62]"
                                          />
                                        </div>

                                            <div>
                                              <label className="block text-gray-700 font-semibold mb-1">
                                                Website URL (Optional)
                                              </label>
                                              <input
                                                type="url"
                                                name="website"
                                                value={formData.website}
                                                onChange={handleChange}
                                                placeholder="https://www.pushtienterprise.com"
                                                className="w-full px-3 py-2 border border-gray-300 rounded text-gray-800 focus:outline-none focus:border-[#0A3D62]"
                                              />
                                            </div>
                                        </div>
                                      </div>

                                  {/* Footer Save Button */}
                                  <div className="flex items-center justify-between pt-4 border-t border-gray-200">
                                    <div className="text-[11px] text-gray-500 flex items-center space-x-1">
                                      <HelpCircle className="w-3.5 h-3.5 text-gray-400" />
                                      <span>Press <strong>Ctrl + S</strong> to quickly save all changes.</span>
                                    </div>

                                    <div className="flex items-center space-x-3">
                                      <button
                                        type="button"
                                        onClick={fetchProfile}
                                        disabled={saving}
                                        className="px-4 py-2 border border-gray-300 rounded text-xs font-semibold text-gray-700 hover:bg-gray-100 transition"
                                      >
                                        Discard / Reset
                                      </button>
                                      <button
                                        type="submit"
                                        disabled={saving}
                                        className="px-6 py-2 bg-[#0A3D62] hover:bg-[#072F4A] text-white rounded text-xs font-bold shadow transition flex items-center space-x-2 disabled:opacity-50"
                                      >
                                        <Save className="w-4 h-4 text-yellow-400" />
                                        <span>{saving ? 'Saving...' : 'Save Profile (Ctrl+S)'}</span>
                                      </button>
                                    </div>
                                  </div>
                              </form>
      </div>
                        </div>
                        );
};

                        export default ProfileMaster;