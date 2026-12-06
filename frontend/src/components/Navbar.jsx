import { useNavigate } from 'react-router-dom';
import { 
  LogOut, 
  Stethoscope, 
  Bell,
  Settings,
  User,
  ChevronDown,
  Search,
  Sparkles
} from 'lucide-react';
import { useState } from 'react';

const Navbar = () => {
  const navigate = useNavigate();
  const role = sessionStorage.getItem('role') || 'patient';
  const [showDropdown, setShowDropdown] = useState(false);

  // Read real user info (stored after login via /auth/me)
  const userName = sessionStorage.getItem('user_name') || 'User';
  const userEmail = sessionStorage.getItem('user_email') || 'user@medlocker.com';

  const handleLogout = () => {
    sessionStorage.clear();
    navigate('/');
  };

  return (
    <nav className="navbar-glass">
      <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between">
        {/* Left - Logo */}
        <div className="flex items-center gap-3">
          <div className="icon-container-blue animate-pulse-glow">
            <Stethoscope className="w-5 h-5 text-blue-400" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-white tracking-tight">MedLocker</h1>
            <p className="text-[10px] text-blue-300/60 uppercase tracking-widest">Healthcare</p>
          </div>
        </div>

        {/* Right - Actions */}
        <div className="flex items-center gap-2">
          {/* Search Bar */}
          <div className="hidden md:flex items-center gap-2 px-4 py-2 rounded-2xl bg-white/5 border border-white/10">
            <Search className="w-4 h-4 text-white/40" />
            <input 
              type="text" 
              placeholder="Search..." 
              className="bg-transparent text-sm text-white placeholder-white/30 outline-none w-40"
            />
          </div>

          {/* Notifications */}
          <button className="btn-icon-glass relative">
            <Bell className="w-5 h-5" />
            <span className="absolute -top-0.5 -right-0.5 w-2.5 h-2.5 bg-pink-500 rounded-full border-2 border-slate-900"></span>
          </button>

          {/* AI Badge */}
          <div className="hidden lg:flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-purple-500/20 border border-purple-500/30">
            <Sparkles className="w-3 h-3 text-purple-400" />
            <span className="text-xs text-purple-300 font-medium">AI Active</span>
          </div>

          {/* Role Badge */}
          <span className="badge-glass-primary capitalize hidden sm:inline-flex">
            {role}
          </span>

          {/* User Menu */}
          <div className="relative">
            <button 
              onClick={() => setShowDropdown(!showDropdown)}
              className="flex items-center gap-2 p-1 rounded-2xl hover:bg-white/10 transition-all"
            >
              <div className="w-9 h-9 rounded-2xl bg-gradient-to-br from-blue-500 to-purple-600 flex items-center justify-center">
                <User className="w-4 h-4 text-white" />
              </div>
              <ChevronDown className={`w-4 h-4 text-white/60 transition-transform ${showDropdown ? 'rotate-180' : ''}`} />
            </button>

            {showDropdown && (
              <>
                <div className="fixed inset-0 z-10" onClick={() => setShowDropdown(false)}></div>
                <div className="absolute right-0 top-full mt-2 w-64 bg-gray-900/95 backdrop-blur-xl border border-gray-700 rounded-xl shadow-2xl p-3 z-30">
                  <div className="px-3 py-2 mb-2 rounded-xl bg-white/5">
                    <p className="text-sm font-semibold text-white">{userName}</p>
                    <p className="text-xs text-gray-400">{userEmail}</p>
                  </div>
                  
                  <button className="w-full flex items-center gap-3 px-3 py-2.5 text-sm text-white/80 hover:bg-white/10 rounded-xl transition-all">
                    <Settings className="w-4 h-4" />
                    Settings
                  </button>
                  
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
  );
};

export default Navbar;