import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  LogOut,
  Stethoscope,
  Bell,
  Settings,
  User,
  ChevronDown,
  Pill,
  CheckCircle2,
  Trash2,
  CheckCheck
} from 'lucide-react';
import useRealtimeUpdates from '../hooks/useRealtimeUpdates';
import { getCurrentUser } from '../api/auth';
import { getMyPatientProfile } from '../api/patient';
import SettingsModal from './SettingsModal';
import InstallAppButton from './InstallAppButton';

const formatTimeAgo = (timestamp) => {
  const diffSec = Math.floor((Date.now() - timestamp) / 1000);
  if (diffSec < 60) return 'Just now';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  return new Date(timestamp).toLocaleDateString();
};

const Navbar = () => {
  const navigate = useNavigate();
  const role = sessionStorage.getItem('role') || 'patient';
  const userId = sessionStorage.getItem('user_id') || 'anon';
  const storageKey = `medlocker_notifications_${userId}_${role}`;

  const [showDropdown, setShowDropdown] = useState(false);
  const [showNotifications, setShowNotifications] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [myPatientId, setMyPatientId] = useState(null);
  const [notifications, setNotifications] = useState(() => {
    try {
      const saved = sessionStorage.getItem(storageKey);
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  // Read real user info (stored after login via /auth/me)
  const [userName, setUserName] = useState(sessionStorage.getItem('user_name') || 'User');
  const [avatarUrl, setAvatarUrl] = useState('');
  const userEmail = sessionStorage.getItem('user_email') || 'user@medlocker.com';

  // Fetch latest avatar (and name) from backend so photo persists across sessions/devices
  useEffect(() => {
    let active = true;
    getCurrentUser()
      .then((user) => {
        if (!active || !user) return;
        if (user.name) {
          setUserName(user.name);
          sessionStorage.setItem('user_name', user.name);
        }
        setAvatarUrl(user.avatar_url || '');
      })
      .catch(() => {
        // Ignore silently
      });
    return () => {
      active = false;
    };
  }, []);

  // Patients only receive notifications belonging to their own patient record
  useEffect(() => {
    if (role !== 'patient') return;
    let active = true;
    getMyPatientProfile()
      .then((profile) => {
        if (active && profile?.patient_id) {
          setMyPatientId(profile.patient_id);
        }
      })
      .catch(() => {
        // Ignore silently if profile not available yet
      });
    return () => {
      active = false;
    };
  }, [role]);

  // Persist notifications for the current tab session
  useEffect(() => {
    try {
      sessionStorage.setItem(storageKey, JSON.stringify(notifications));
    } catch {
      // Ignore storage quota issues
    }
  }, [notifications, storageKey]);

  const addNotification = useCallback((item) => {
    setNotifications((prev) => [item, ...prev].slice(0, 20));
  }, []);

  useRealtimeUpdates((event) => {
    if (!event?.type) return;

    // For patients, ignore events targeting other patients
    if (role === 'patient') {
      if (!myPatientId || Number(event.patient_id) !== Number(myPatientId)) return;
    }

    const id = `${event.type}-${event.prescription_id || ''}-${Date.now()}`;
    if (event.type === 'prescription_created') {
      addNotification({
        id,
        type: 'created',
        title: 'New Prescription',
        message:
          role === 'patient'
            ? event.diagnosis
              ? `Your doctor prescribed treatment for ${event.diagnosis}`
              : 'A new prescription was added by your doctor.'
            : `Patient #${event.patient_id}${event.diagnosis ? ` • ${event.diagnosis}` : ''}`,
        timestamp: Date.now(),
        read: false
      });
    } else if (event.type === 'prescription_dispensed') {
      addNotification({
        id,
        type: 'dispensed',
        title: 'Prescription Dispensed',
        message:
          role === 'patient'
            ? `Your prescription #${event.prescription_id} has been dispensed.`
            : `Patient #${event.patient_id} • Rx #${event.prescription_id}`,
        timestamp: Date.now(),
        read: false
      });
    } else if (event.type === 'verification_requested' && role === 'admin') {
      addNotification({
        id: `verify-${event.user_id}-${Date.now()}`,
        type: 'created',
        title: `New ${event.role === 'doctor' ? 'Doctor' : 'Pharmacy'} Verification`,
        message: `${event.name} • License: ${event.license_number}`,
        timestamp: Date.now(),
        read: false
      });
    }
  });

  const unreadCount = notifications.filter((n) => !n.read).length;

  const markAllRead = () => {
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
  };

  const markOneRead = (id) => {
    setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, read: true } : n)));
  };

  const clearNotifications = () => {
    setNotifications([]);
  };

  const toggleNotifications = () => {
    setShowDropdown(false);
    setShowNotifications((prev) => !prev);
  };

  const toggleUserMenu = () => {
    setShowNotifications(false);
    setShowDropdown((prev) => !prev);
  };

  const handleLogout = () => {
    sessionStorage.clear();
    navigate('/');
  };

  return (
    <>
    <nav className="navbar-glass">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-2">
        {/* Left - Logo */}
        <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
          <div className="icon-container-blue animate-pulse-glow p-2.5 sm:p-3">
            <Stethoscope className="w-5 h-5 text-blue-400" />
          </div>
          <div>
            <h1 className="text-lg sm:text-xl font-bold text-white tracking-tight leading-none">MedLocker</h1>
            <p className="text-[10px] text-blue-300/60 uppercase tracking-widest mt-0.5">Healthcare</p>
          </div>
        </div>

        {/* Right - Actions */}
        <div className="flex items-center gap-2">
          {/* Notifications */}
          <div className="relative">
            <button
              onClick={toggleNotifications}
              aria-label="Notifications"
              className="btn-icon-glass relative"
            >
              <Bell className="w-5 h-5" />
              {unreadCount > 0 && (
                <span className="absolute -top-1 -right-1 min-w-[20px] h-5 px-1 bg-pink-500 text-white text-[10px] font-bold rounded-full border-2 border-slate-900 flex items-center justify-center">
                  {unreadCount > 9 ? '9+' : unreadCount}
                </span>
              )}
            </button>

            {showNotifications && (
              <>
                <div
                  className="fixed inset-0 z-30"
                  onClick={() => setShowNotifications(false)}
                ></div>
                <div className="absolute right-0 top-full mt-2 w-[calc(100vw-2rem)] sm:w-80 bg-gray-900/95 backdrop-blur-xl border border-gray-700 rounded-2xl shadow-2xl overflow-hidden z-40">
                  <div className="px-4 py-3 border-b border-white/10 flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <h3 className="text-sm font-semibold text-white">Notifications</h3>
                      {unreadCount > 0 && (
                        <span className="text-[10px] px-2 py-0.5 rounded-full bg-pink-500/20 text-pink-300 font-semibold">
                          {unreadCount} new
                        </span>
                      )}
                    </div>
                    {notifications.length > 0 && (
                      <div className="flex items-center gap-2">
                        {unreadCount > 0 && (
                          <button
                            onClick={markAllRead}
                            title="Mark all as read"
                            className="text-xs text-blue-400 hover:text-blue-300 inline-flex items-center gap-1"
                          >
                            <CheckCheck className="w-3.5 h-3.5" />
                          </button>
                        )}
                        <button
                          onClick={clearNotifications}
                          title="Clear all"
                          className="text-xs text-white/40 hover:text-red-400 inline-flex items-center gap-1"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}
                  </div>

                  <div className="max-h-80 overflow-y-auto divide-y divide-white/5">
                    {notifications.length === 0 ? (
                      <div className="py-10 px-4 text-center">
                        <Bell className="w-8 h-8 text-white/15 mx-auto mb-2" />
                        <p className="text-sm text-white/40">No notifications yet</p>
                        <p className="text-xs text-white/25 mt-1">
                          Live prescription updates will appear here
                        </p>
                      </div>
                    ) : (
                      notifications.map((item) => (
                        <button
                          key={item.id}
                          onClick={() => markOneRead(item.id)}
                          className={`w-full text-left px-4 py-3 flex items-start gap-3 hover:bg-white/5 transition-colors ${
                            item.read ? 'opacity-65' : 'bg-blue-500/5'
                          }`}
                        >
                          <div
                            className={`p-2 rounded-xl flex-shrink-0 ${
                              item.type === 'dispensed'
                                ? 'bg-emerald-500/15 text-emerald-400'
                                : 'bg-blue-500/15 text-blue-400'
                            }`}
                          >
                            {item.type === 'dispensed' ? (
                              <CheckCircle2 className="w-4 h-4" />
                            ) : (
                              <Pill className="w-4 h-4" />
                            )}
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center justify-between gap-2">
                              <p className="text-xs font-semibold text-white truncate">
                                {item.title}
                              </p>
                              <span className="text-[10px] text-white/35 flex-shrink-0">
                                {formatTimeAgo(item.timestamp)}
                              </span>
                            </div>
                            <p className="text-xs text-white/55 mt-0.5 leading-snug">
                              {item.message}
                            </p>
                          </div>
                          {!item.read && (
                            <span className="w-2 h-2 rounded-full bg-pink-500 mt-1.5 flex-shrink-0" />
                          )}
                        </button>
                      ))
                    )}
                  </div>
                </div>
              </>
            )}
          </div>

          {/* Role Badge */}
          <span className="badge-glass-primary capitalize hidden sm:inline-flex">
            {role}
          </span>

          {/* User Menu */}
          <div className="relative">
            <button
              onClick={toggleUserMenu}
              className="flex items-center gap-2 p-1 rounded-2xl hover:bg-white/10 transition-all"
            >
              <div className="w-9 h-9 rounded-2xl overflow-hidden bg-gradient-to-br from-blue-500 to-purple-600 flex items-center justify-center">
                {avatarUrl ? (
                  <img src={avatarUrl} alt={userName} className="w-full h-full object-cover" />
                ) : (
                  <User className="w-4 h-4 text-white" />
                )}
              </div>
              <ChevronDown className={`w-4 h-4 text-white/60 transition-transform ${showDropdown ? 'rotate-180' : ''}`} />
            </button>

            {showDropdown && (
              <>
                <div className="fixed inset-0 z-30" onClick={() => setShowDropdown(false)}></div>
                <div className="absolute right-0 top-full mt-2 w-64 bg-gray-900/95 backdrop-blur-xl border border-gray-700 rounded-xl shadow-2xl p-3 z-40">
                  <div className="px-3 py-2 mb-2 rounded-xl bg-white/5 flex items-center gap-3">
                    <div className="w-9 h-9 rounded-xl overflow-hidden bg-gradient-to-br from-blue-500 to-purple-600 flex items-center justify-center flex-shrink-0">
                      {avatarUrl ? (
                        <img src={avatarUrl} alt={userName} className="w-full h-full object-cover" />
                      ) : (
                        <User className="w-4 h-4 text-white" />
                      )}
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-white truncate">{userName}</p>
                      <p className="text-xs text-gray-400 truncate">{userEmail}</p>
                    </div>
                  </div>

                  <button
                    onClick={() => {
                      setShowDropdown(false);
                      setShowSettings(true);
                    }}
                    className="w-full flex items-center gap-3 px-3 py-2.5 text-sm text-white/80 hover:bg-white/10 rounded-xl transition-all"
                  >
                    <Settings className="w-4 h-4" />
                    Settings
                  </button>

                  <InstallAppButton
                    variant="menu-item"
                    onTriggered={() => setShowDropdown(false)}
                  />

                  <div className="divider-glass my-2"></div>

                  <button
                    onClick={handleLogout}
                    className="w-full flex items-center gap-3 px-3 py-2.5 text-sm text-red-400 hover:bg-red-500/10 rounded-xl transition-all"
                  >
                    <LogOut className="w-4 h-4" />
                    Sign Out
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      </div>
    </nav>

    <SettingsModal
      isOpen={showSettings}
      onClose={() => setShowSettings(false)}
      onProfileUpdated={({ name, avatarUrl: newAvatar }) => {
        setUserName(name);
        setAvatarUrl(newAvatar || '');
      }}
    />
    </>
  );
};

export default Navbar;
