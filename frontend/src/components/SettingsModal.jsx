import { useState, useEffect, useRef } from 'react';
import {
  X,
  User,
  Lock,
  Save,
  CheckCircle2,
  AlertCircle,
  Stethoscope,
  Mail,
  Shield,
  Camera,
  Trash2
} from 'lucide-react';
import { getCurrentUser, updateMyProfile } from '../api/auth';
import { getMyPatientProfile, updatePatientProfile } from '../api/patient';

const resizeImageToDataUrl = (file, maxSize = 256) =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read file'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Invalid image file'));
      img.onload = () => {
        const canvas = document.createElement('canvas');
        let { width, height } = img;
        if (width > height && width > maxSize) {
          height = Math.round((height * maxSize) / width);
          width = maxSize;
        } else if (height > maxSize) {
          width = Math.round((width * maxSize) / height);
          height = maxSize;
        }
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL('image/jpeg', 0.82));
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });

const SettingsModal = ({ isOpen, onClose, onProfileUpdated }) => {
  const role = sessionStorage.getItem('role') || 'patient';
  const fileInputRef = useRef(null);
  const [activeTab, setActiveTab] = useState('profile');
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [status, setStatus] = useState(null); // { type: 'success' | 'error', message }

  const [profile, setProfile] = useState({
    name: sessionStorage.getItem('user_name') || '',
    email: sessionStorage.getItem('user_email') || '',
    avatar_url: '',
    specialization: '',
    hospital_name: '',
    dob: '',
    gender: '',
    blood_group: '',
    allergies: '',
    emergency_contact: ''
  });

  const [passwords, setPasswords] = useState({
    current_password: '',
    new_password: '',
    confirm_password: ''
  });

  useEffect(() => {
    if (!isOpen) return;
    setStatus(null);
    setActiveTab('profile');
    setPasswords({ current_password: '', new_password: '', confirm_password: '' });

    let active = true;
    const loadData = async () => {
      setLoading(true);
      try {
        const user = await getCurrentUser();
        const next = {
          name: user.name || '',
          email: user.email || '',
          avatar_url: user.avatar_url || '',
          specialization: user.specialization || '',
          hospital_name: user.hospital_name || '',
          dob: '',
          gender: '',
          blood_group: '',
          allergies: '',
          emergency_contact: ''
        };

        if (role === 'patient') {
          try {
            const patient = await getMyPatientProfile();
            next.name = patient.full_name || next.name;
            next.dob = patient.dob || '';
            next.gender = patient.gender || '';
            next.blood_group = patient.blood_group || '';
            next.allergies = patient.allergies || '';
            next.emergency_contact = patient.emergency_contact || '';
          } catch {
            // Keep basic user fields if patient record missing
          }
        }

        if (active) setProfile(next);
      } catch {
        if (active) setStatus({ type: 'error', message: 'Failed to load profile details.' });
      } finally {
        if (active) setLoading(false);
      }
    };

    loadData();
    return () => {
      active = false;
    };
  }, [isOpen, role]);

  if (!isOpen) return null;

  const handleAvatarSelect = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    e.target.value = '';

    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      setStatus({ type: 'error', message: 'Please select a JPG, PNG, or WebP image.' });
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setStatus({ type: 'error', message: 'Image must be smaller than 5 MB.' });
      return;
    }

    try {
      const dataUrl = await resizeImageToDataUrl(file, 256);
      setProfile((prev) => ({ ...prev, avatar_url: dataUrl }));
      setStatus(null);
    } catch {
      setStatus({ type: 'error', message: 'Failed to process image.' });
    }
  };

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    if (!profile.name.trim()) {
      setStatus({ type: 'error', message: 'Name cannot be empty.' });
      return;
    }

    setSaving(true);
    setStatus(null);
    try {
      const payload = {
        name: profile.name.trim(),
        avatar_url: profile.avatar_url || ''
      };
      if (role === 'doctor') {
        payload.specialization = profile.specialization;
        payload.hospital_name = profile.hospital_name;
      }

      const authRes = await updateMyProfile(payload);
      const updatedUser = authRes?.user;

      if (role === 'patient') {
        await updatePatientProfile({
          full_name: profile.name.trim(),
          dob: profile.dob,
          gender: profile.gender,
          blood_group: profile.blood_group,
          allergies: profile.allergies,
          emergency_contact: profile.emergency_contact
        });
        window.dispatchEvent(new Event('medlocker:profile-updated'));
      }

      const savedName = updatedUser?.name || profile.name.trim();
      const savedAvatar = updatedUser?.avatar_url || '';
      sessionStorage.setItem('user_name', savedName);
      onProfileUpdated?.({ name: savedName, avatarUrl: savedAvatar });
      setStatus({ type: 'success', message: 'Profile updated successfully!' });
    } catch (error) {
      setStatus({
        type: 'error',
        message: error.response?.data?.detail || 'Failed to update profile.'
      });
    } finally {
      setSaving(false);
    }
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();
    setStatus(null);

    if (!passwords.current_password || !passwords.new_password) {
      setStatus({ type: 'error', message: 'Please fill in all password fields.' });
      return;
    }
    if (passwords.new_password.length < 6) {
      setStatus({ type: 'error', message: 'New password must be at least 6 characters.' });
      return;
    }
    if (passwords.new_password !== passwords.confirm_password) {
      setStatus({ type: 'error', message: 'New passwords do not match.' });
      return;
    }

    setSaving(true);
    try {
      await updateMyProfile({
        current_password: passwords.current_password,
        new_password: passwords.new_password
      });
      setPasswords({ current_password: '', new_password: '', confirm_password: '' });
      setStatus({ type: 'success', message: 'Password changed successfully!' });
    } catch (error) {
      setStatus({
        type: 'error',
        message: error.response?.data?.detail || 'Failed to change password.'
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="modal-overlay-glass" onClick={onClose}>
      <div className="modal-glass" onClick={(e) => e.stopPropagation()}>
        {/* Header */}
        <div className="flex items-start justify-between mb-6">
          <div className="flex items-center gap-3">
            <div className="icon-container-blue">
              <User className="w-5 h-5 text-blue-400" />
            </div>
            <div>
              <h2 className="text-xl font-bold text-white">Profile &amp; Settings</h2>
              <p className="text-xs text-white/45 capitalize">{role} account</p>
            </div>
          </div>
          <button
            onClick={onClose}
            aria-label="Close settings"
            className="p-2 rounded-xl text-white/50 hover:text-white hover:bg-white/10 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tabs */}
        <div className="grid grid-cols-2 gap-2 p-1 rounded-2xl bg-white/5 border border-white/10 mb-6">
          <button
            type="button"
            onClick={() => {
              setActiveTab('profile');
              setStatus(null);
            }}
            className={`py-2.5 rounded-xl text-sm font-semibold inline-flex items-center justify-center gap-2 transition-all ${
              activeTab === 'profile'
                ? 'bg-gradient-to-r from-blue-500/70 to-purple-500/70 text-white'
                : 'text-white/55 hover:text-white'
            }`}
          >
            <User className="w-4 h-4" />
            Edit Profile
          </button>
          <button
            type="button"
            onClick={() => {
              setActiveTab('password');
              setStatus(null);
            }}
            className={`py-2.5 rounded-xl text-sm font-semibold inline-flex items-center justify-center gap-2 transition-all ${
              activeTab === 'password'
                ? 'bg-gradient-to-r from-blue-500/70 to-purple-500/70 text-white'
                : 'text-white/55 hover:text-white'
            }`}
          >
            <Lock className="w-4 h-4" />
            Password
          </button>
        </div>

        {/* Inline Status Banner */}
        {status && (
          <div
            className={`mb-5 px-4 py-3 rounded-2xl flex items-center gap-2.5 text-sm border ${
              status.type === 'success'
                ? 'bg-emerald-500/15 border-emerald-500/30 text-emerald-300'
                : 'bg-red-500/15 border-red-500/30 text-red-300'
            }`}
          >
            {status.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 flex-shrink-0" />
            ) : (
              <AlertCircle className="w-4 h-4 flex-shrink-0" />
            )}
            <span>{status.message}</span>
          </div>
        )}

        {loading ? (
          <div className="py-12 flex flex-col items-center justify-center">
            <div className="w-10 h-10 rounded-full border-2 border-white/20 border-t-blue-400 animate-spin" />
            <p className="text-xs text-white/40 mt-3">Loading profile...</p>
          </div>
        ) : activeTab === 'profile' ? (
          <form onSubmit={handleSaveProfile} className="space-y-4">
            {/* Avatar Upload */}
            <div className="flex items-center gap-4 p-3 rounded-2xl bg-white/5 border border-white/10">
              <div className="w-16 h-16 rounded-2xl overflow-hidden bg-gradient-to-br from-blue-500 to-purple-600 flex items-center justify-center flex-shrink-0 border border-white/20">
                {profile.avatar_url ? (
                  <img
                    src={profile.avatar_url}
                    alt={profile.name || 'Profile'}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <User className="w-7 h-7 text-white" />
                )}
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-semibold text-white">Profile Photo</p>
                <p className="text-xs text-white/45 mb-2">JPG, PNG or WebP (max 5 MB)</p>
                <div className="flex items-center gap-2">
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    className="hidden"
                    onChange={handleAvatarSelect}
                  />
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="btn-glass py-1.5 px-3 text-xs"
                  >
                    <Camera className="w-3.5 h-3.5" />
                    {profile.avatar_url ? 'Change Photo' : 'Upload Photo'}
                  </button>
                  {profile.avatar_url && (
                    <button
                      type="button"
                      onClick={() => setProfile((prev) => ({ ...prev, avatar_url: '' }))}
                      className="btn-glass-danger py-1.5 px-3 text-xs"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      Remove
                    </button>
                  )}
                </div>
              </div>
            </div>

            {/* Name */}
            <div>
              <label className="block text-xs font-medium text-white/60 mb-1.5 ml-1">
                {role === 'pharmacy' ? 'Pharmacy Name' : 'Full Name'}
              </label>
              <input
                type="text"
                required
                className="input-glass py-2.5 text-sm"
                value={profile.name}
                onChange={(e) => setProfile({ ...profile, name: e.target.value })}
              />
            </div>

            {/* Email (read-only) */}
            <div>
              <label className="block text-xs font-medium text-white/60 mb-1.5 ml-1">
                Email Address
              </label>
              <div className="relative">
                <Mail className="absolute left-3.5 top-3 w-4 h-4 text-white/30" />
                <input
                  type="email"
                  disabled
                  className="input-glass py-2.5 pl-10 text-sm opacity-60 cursor-not-allowed"
                  value={profile.email}
                />
              </div>
            </div>

            {/* Doctor Fields */}
            {role === 'doctor' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                <div>
                  <label className="block text-xs font-medium text-white/60 mb-1.5 ml-1">
                    Specialization
                  </label>
                  <div className="relative">
                    <Stethoscope className="absolute left-3.5 top-3 w-4 h-4 text-white/30" />
                    <input
                      type="text"
                      placeholder="e.g., Cardiologist"
                      className="input-glass py-2.5 pl-10 text-sm"
                      value={profile.specialization}
                      onChange={(e) => setProfile({ ...profile, specialization: e.target.value })}
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-medium text-white/60 mb-1.5 ml-1">
                    Hospital Name
                  </label>
                  <input
                    type="text"
                    placeholder="e.g., City Hospital"
                    className="input-glass py-2.5 text-sm"
                    value={profile.hospital_name}
                    onChange={(e) => setProfile({ ...profile, hospital_name: e.target.value })}
                  />
                </div>
              </div>
            )}

            {/* Patient Fields */}
            {role === 'patient' && (
              <>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-white/60 mb-1.5 ml-1">
                      Date of Birth
                    </label>
                    <input
                      type="date"
                      className="input-glass py-2.5 text-sm"
                      value={profile.dob}
                      onChange={(e) => setProfile({ ...profile, dob: e.target.value })}
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-white/60 mb-1.5 ml-1">
                      Gender
                    </label>
                    <select
                      className="select-glass py-2.5 text-sm bg-slate-900"
                      value={profile.gender}
                      onChange={(e) => setProfile({ ...profile, gender: e.target.value })}
                    >
                      <option value="" className="bg-slate-900">Select</option>
                      <option value="Male" className="bg-slate-900">Male</option>
                      <option value="Female" className="bg-slate-900">Female</option>
                      <option value="Other" className="bg-slate-900">Other</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-white/60 mb-1.5 ml-1">
                      Blood Group
                    </label>
                    <input
                      type="text"
                      placeholder="e.g., O+"
                      className="input-glass py-2.5 text-sm"
                      value={profile.blood_group}
                      onChange={(e) => setProfile({ ...profile, blood_group: e.target.value })}
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-white/60 mb-1.5 ml-1">
                      Emergency Contact
                    </label>
                    <input
                      type="text"
                      placeholder="Phone number"
                      className="input-glass py-2.5 text-sm"
                      value={profile.emergency_contact}
                      onChange={(e) => setProfile({ ...profile, emergency_contact: e.target.value })}
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-white/60 mb-1.5 ml-1">
                    Allergies
                  </label>
                  <input
                    type="text"
                    placeholder="e.g., Penicillin, None"
                    className="input-glass py-2.5 text-sm"
                    value={profile.allergies}
                    onChange={(e) => setProfile({ ...profile, allergies: e.target.value })}
                  />
                </div>
              </>
            )}

            <div className="flex justify-end gap-3 pt-3">
              <button type="button" onClick={onClose} className="btn-glass py-2.5 px-5 text-sm">
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="btn-glass-primary py-2.5 px-5 text-sm"
              >
                {saving ? (
                  <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                ) : (
                  <>
                    <Save className="w-4 h-4" />
                    Save Changes
                  </>
                )}
              </button>
            </div>
          </form>
        ) : (
          <form onSubmit={handleChangePassword} className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-white/60 mb-1.5 ml-1">
                Current Password
              </label>
              <input
                type="password"
                required
                className="input-glass py-2.5 text-sm"
                placeholder="Enter current password"
                value={passwords.current_password}
                onChange={(e) => setPasswords({ ...passwords, current_password: e.target.value })}
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-white/60 mb-1.5 ml-1">
                New Password
              </label>
              <input
                type="password"
                required
                className="input-glass py-2.5 text-sm"
                placeholder="Min. 6 characters"
                value={passwords.new_password}
                onChange={(e) => setPasswords({ ...passwords, new_password: e.target.value })}
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-white/60 mb-1.5 ml-1">
                Confirm New Password
              </label>
              <input
                type="password"
                required
                className="input-glass py-2.5 text-sm"
                placeholder="Re-enter new password"
                value={passwords.confirm_password}
                onChange={(e) => setPasswords({ ...passwords, confirm_password: e.target.value })}
              />
            </div>

            <div className="flex items-center gap-2 text-xs text-white/40 pt-1">
              <Shield className="w-3.5 h-3.5" />
              <span>Your current password is verified before updating.</span>
            </div>

            <div className="flex justify-end gap-3 pt-2">
              <button type="button" onClick={onClose} className="btn-glass py-2.5 px-5 text-sm">
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="btn-glass-primary py-2.5 px-5 text-sm"
              >
                {saving ? (
                  <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                ) : (
                  <>
                    <Lock className="w-4 h-4" />
                    Update Password
                  </>
                )}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};

export default SettingsModal;
