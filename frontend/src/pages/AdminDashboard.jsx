import { useState, useEffect } from 'react';
import Navbar from '../components/Navbar';
import LoadingSpinner from '../components/LoadingSpinner';
import AdminVerificationsPanel from '../components/AdminVerificationsPanel';
import AdminAuditLogsPanel from '../components/AdminAuditLogsPanel';
import useRealtimeUpdates from '../hooks/useRealtimeUpdates';
import { getDiseaseStats, getGlobalSummary, getVerifications } from '../api/admin';
import { 
  BarChart, 
  Bar, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  ResponsiveContainer, 
  PieChart, 
  Pie, 
  Cell,
  AreaChart,
  Area
} from 'recharts';
import { 
  TrendingUp, 
  Activity, 
  Brain, 
  Shield, 
  Users,
  Sparkles,
  Zap,
  Globe,
  Heart,
  AlertCircle,
  ChevronUp,
  ChevronDown,
  BarChart3,
  PieChart as PieChartIcon,
  ShieldCheck,
  ScrollText
} from 'lucide-react';

const COLORS = ['#60a5fa', '#34d399', '#fbbf24', '#f87171', '#a78bfa', '#f472b6'];
const GRADIENTS = [
  ['#3b82f6', '#8b5cf6'],
  ['#10b981', '#06b6d4'],
  ['#f59e0b', '#ef4444'],
  ['#ef4444', '#ec4899'],
  ['#8b5cf6', '#ec4899'],
  ['#ec4899', '#f59e0b']
];

const AdminDashboard = () => {
  const [diseaseData, setDiseaseData] = useState(null);
  const [globalSummary, setGlobalSummary] = useState('');
  const [loading, setLoading] = useState(true);
  const [chartType, setChartType] = useState('bar');
  const [activeView, setActiveView] = useState('analytics');
  const [pendingCount, setPendingCount] = useState(0);

  useEffect(() => {
    fetchAdminData();
  }, []);

  useRealtimeUpdates((event) => {
    if (event?.type === 'verification_requested' || event?.type === 'verification_updated') {
      getVerifications('pending')
        .then((res) => setPendingCount(res.pending_count ?? 0))
        .catch(() => {});
    }
  });

  const fetchAdminData = async () => {
    try {
      const [stats, summary, verifications] = await Promise.all([
        getDiseaseStats(),
        getGlobalSummary(),
        getVerifications('pending').catch(() => ({ pending_count: 0 }))
      ]);
      
      const chartData = Object.entries(stats || {})
        .filter(([, value]) => typeof value === 'number')
        .map(([name, value]) => ({
          name,
          cases: value
        }));
      
      setDiseaseData(chartData);
      setGlobalSummary(summary.summary);
      setPendingCount(verifications.pending_count ?? 0);
    } catch (error) {
      console.error('Error fetching admin data:', error);
    } finally {
      setLoading(false);
    }
  };

  if (loading) return <LoadingSpinner message="Loading analytics dashboard..." />;

  const totalCases = diseaseData?.reduce((sum, d) => sum + d.cases, 0) || 0;
  const topDisease = diseaseData?.reduce((max, d) => d.cases > max.cases ? d : max, diseaseData[0]);

  return (
    <div className="min-h-screen relative z-10">
      <Navbar />
      
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 sm:py-8">
        {/* Header */}
        <div className="mb-6 sm:mb-8">
          <div className="glass-gradient-border p-5 sm:p-8 relative overflow-hidden">
            <div className="absolute top-0 right-0 w-96 h-96 bg-purple-500/10 rounded-full blur-3xl"></div>
            <div className="absolute bottom-0 left-0 w-72 h-72 bg-pink-500/10 rounded-full blur-3xl"></div>
            
            <div className="relative flex flex-col md:flex-row md:items-center md:justify-between gap-4">
              <div>
                <div className="flex items-center gap-3 mb-2">
                  <div className="icon-container-purple">
                    <Activity className="w-6 h-6 text-purple-400" />
                  </div>
                  <div className="badge-glass">
                    <Zap className="w-3 h-3 text-yellow-400" />
                    Real-time
                  </div>
                </div>
                <h1 className="text-2xl sm:text-3xl font-bold text-white">
                  {activeView === 'analytics'
                    ? 'Admin Analytics'
                    : activeView === 'verifications'
                      ? 'Verification Requests'
                      : 'System Audit Logs'}
                </h1>
                <p className="text-sm text-white/50 mt-1">
                  {activeView === 'analytics'
                    ? 'Disease surveillance & blockchain monitoring'
                    : activeView === 'verifications'
                      ? 'Review doctor & pharmacy license certificates'
                      : 'Tamper-evident timeline of clinical & admin actions'}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2 sm:gap-3">
                <button
                  type="button"
                  onClick={() => setActiveView('analytics')}
                  className={`btn-glass py-2 px-4 text-xs sm:text-sm ${
                    activeView === 'analytics' ? 'bg-white/20 border-white/30' : ''
                  }`}
                >
                  <BarChart3 className="w-4 h-4" />
                  Analytics
                </button>
                <button
                  type="button"
                  onClick={() => setActiveView('verifications')}
                  className={`btn-glass py-2 px-4 text-xs sm:text-sm relative ${
                    activeView === 'verifications' ? 'bg-white/20 border-white/30' : ''
                  }`}
                >
                  <ShieldCheck className="w-4 h-4" />
                  Verifications
                  {pendingCount > 0 && (
                    <span className="ml-1 min-w-[20px] h-5 px-1.5 rounded-full bg-amber-400 text-slate-950 text-[10px] font-bold inline-flex items-center justify-center">
                      {pendingCount}
                    </span>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => setActiveView('audit')}
                  className={`btn-glass py-2 px-4 text-xs sm:text-sm ${
                    activeView === 'audit' ? 'bg-white/20 border-white/30' : ''
                  }`}
                >
                  <ScrollText className="w-4 h-4" />
                  Audit Logs
                </button>
                {activeView === 'analytics' && (
                  <>
                    <button 
                      onClick={() => setChartType('bar')}
                      className={`btn-icon-glass p-2.5 ${chartType === 'bar' ? 'bg-white/20' : ''}`}
                    >
                      <BarChart3 className="w-4 h-4" />
                    </button>
                    <button 
                      onClick={() => setChartType('pie')}
                      className={`btn-icon-glass p-2.5 ${chartType === 'pie' ? 'bg-white/20' : ''}`}
                    >
                      <PieChartIcon className="w-4 h-4" />
                    </button>
                  </>
                )}
              </div>
            </div>
          </div>
        </div>

        {activeView === 'verifications' ? (
          <AdminVerificationsPanel onPendingCountChange={setPendingCount} />
        ) : activeView === 'audit' ? (
          <AdminAuditLogsPanel />
        ) : (
        <>
        {/* Stats Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
          {[
            { 
              icon: Activity, 
              label: 'Total Cases', 
              value: totalCases, 
              change: '+12.5%',
              up: true,
              color: 'blue',
              gradient: 'from-blue-500/20 to-purple-500/20'
            },
            { 
              icon: TrendingUp, 
              label: 'Disease Types', 
              value: diseaseData?.length || 0, 
              change: 'Active',
              up: true,
              color: 'green',
              gradient: 'from-green-500/20 to-teal-500/20'
            },
            { 
              icon: Shield, 
              label: 'Verified Records', 
              value: '100%', 
              change: 'Secure',
              up: true,
              color: 'purple',
              gradient: 'from-purple-500/20 to-pink-500/20'
            },
            { 
              icon: Users, 
              label: 'Top Disease', 
              value: topDisease?.name || 'N/A', 
              change: `${topDisease?.cases || 0} cases`,
              up: false,
              color: 'pink',
              gradient: 'from-pink-500/20 to-red-500/20'
            }
          ].map((stat, index) => (
            <div key={index} className={`glass-gradient-border p-6 relative overflow-hidden group hover:scale-105 transition-transform`}>
              <div className={`absolute inset-0 bg-gradient-to-br ${stat.gradient} opacity-0 group-hover:opacity-100 transition-opacity`}></div>
              <div className="relative">
                <div className="flex items-start justify-between mb-4">
                  <div className={`icon-container-${stat.color}`}>
                    <stat.icon className="w-5 h-5" />
                  </div>
                  <span className={`flex items-center gap-1 text-xs font-semibold ${
                    stat.up ? 'text-green-400' : 'text-red-400'
                  }`}>
                    {stat.up ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
                    {stat.change}
                  </span>
                </div>
                <p className="text-3xl font-bold text-white">{stat.value}</p>
                <p className="text-sm text-white/50 mt-1">{stat.label}</p>
              </div>
            </div>
          ))}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Chart Section */}
          <div className="lg:col-span-2 glass-gradient-border p-6">
            <div className="flex items-center justify-between mb-6">
              <h3 className="text-xl font-bold text-white flex items-center gap-2">
                <Activity className="w-5 h-5 text-blue-400" />
                Disease Distribution
              </h3>
              <div className="badge-glass-primary">
                <Globe className="w-3 h-3" />
                Global Data
              </div>
            </div>
            
            <div className="h-[280px] sm:h-[400px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              {chartType === 'bar' ? (
                <BarChart data={diseaseData || []}>
                  <defs>
                    {GRADIENTS.map(([start, end], index) => (
                      <linearGradient key={index} id={`bar-grad-${index}`} x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor={start} stopOpacity={0.95} />
                        <stop offset="100%" stopColor={end} stopOpacity={0.45} />
                      </linearGradient>
                    ))}
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
                  <XAxis 
                    dataKey="name" 
                    stroke="rgba(255,255,255,0.3)"
                    tick={{ fill: 'rgba(255,255,255,0.5)', fontSize: 12 }}
                  />
                  <YAxis 
                    stroke="rgba(255,255,255,0.3)"
                    tick={{ fill: 'rgba(255,255,255,0.5)', fontSize: 12 }}
                  />
                  <Tooltip 
                    contentStyle={{ 
                      background: 'rgba(15,23,42,0.95)',
                      backdropFilter: 'blur(20px)',
                      border: '1px solid rgba(255,255,255,0.1)',
                      borderRadius: '16px',
                      color: 'white'
                    }} 
                  />
                  <Bar dataKey="cases" radius={[8, 8, 0, 0]} barSize={50}>
                    {(diseaseData || []).map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={`url(#bar-grad-${index % GRADIENTS.length})`} />
                    ))}
                  </Bar>
                </BarChart>
              ) : (
                <PieChart>
                  <Pie
                    data={diseaseData}
                    cx="50%"
                    cy="50%"
                    labelLine={false}
                    label={({ name, percent }) => `${name} (${(percent * 100).toFixed(0)}%)`}
                    outerRadius={150}
                    innerRadius={60}
                    fill="#8884d8"
                    dataKey="cases"
                    paddingAngle={5}
                  >
                    {diseaseData?.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip 
                    contentStyle={{ 
                      background: 'rgba(15,23,42,0.95)',
                      backdropFilter: 'blur(20px)',
                      border: '1px solid rgba(255,255,255,0.1)',
                      borderRadius: '16px',
                      color: 'white'
                    }} 
                  />
                </PieChart>
              )}
            </ResponsiveContainer>
            </div>
          </div>

          {/* AI Summary */}
          <div className="space-y-6">
            <div className="glass-purple p-6 relative overflow-hidden h-full">
              <div className="absolute top-0 right-0 w-48 h-48 bg-purple-500/10 rounded-full blur-2xl"></div>
              <div className="absolute bottom-0 left-0 w-32 h-32 bg-pink-500/10 rounded-full blur-2xl"></div>
              
              <div className="relative">
                <div className="flex items-center gap-3 mb-6">
                  <div className="icon-container-purple animate-pulse-glow">
                    <Brain className="w-6 h-6 text-purple-400" />
                  </div>
                  <div>
                    <h3 className="text-lg font-bold text-white">AI Insights</h3>
                    <p className="text-xs text-purple-300/60">Gemini AI Analysis</p>
                  </div>
                  <Sparkles className="w-4 h-4 text-purple-400 ml-auto animate-pulse" />
                </div>
                
                <p className="text-white/70 leading-relaxed text-sm">
                  {globalSummary || 'Analyzing global health data...'}
                </p>

                <div className="mt-6 space-y-3">
                  <div className="glass p-3 rounded-xl">
                    <div className="flex items-center gap-2 text-xs text-green-400">
                      <Heart className="w-3 h-3" />
                      Real-time Monitoring Active
                    </div>
                  </div>
                  <div className="glass p-3 rounded-xl">
                    <div className="flex items-center gap-2 text-xs text-blue-400">
                      <Shield className="w-3 h-3" />
                      Blockchain Verified Data
                    </div>
                  </div>
                  <div className="glass p-3 rounded-xl">
                    <div className="flex items-center gap-2 text-xs text-yellow-400">
                      <Globe className="w-3 h-3" />
                      Multi-Region Coverage
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Recent Activity */}
        <div className="mt-8 glass-gradient-border p-6">
          <h3 className="text-xl font-bold text-white mb-6 flex items-center gap-2">
            <Activity className="w-5 h-5 text-blue-400" />
            Disease Breakdown
          </h3>
          
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {diseaseData?.map((disease, index) => (
              <div key={index} className="glass p-5 hover:bg-white/10 transition-all group cursor-pointer">
                <div className="flex items-start justify-between mb-3">
                  <div className="flex items-center gap-3">
                    <div className="w-3 h-3 rounded-full" style={{ backgroundColor: COLORS[index % COLORS.length] }}></div>
                    <h4 className="font-bold text-white">{disease.name}</h4>
                  </div>
                  <span className="badge-glass-primary text-xs">
                    {((disease.cases / totalCases) * 100).toFixed(1)}%
                  </span>
                </div>
                
                <p className="text-3xl font-bold text-white mb-2">{disease.cases}</p>
                <p className="text-xs text-white/40">Reported Cases</p>
                
                {/* Progress Bar */}
                <div className="mt-4 h-1.5 rounded-full bg-white/5 overflow-hidden">
                  <div 
                    className="h-full rounded-full transition-all duration-1000"
                    style={{ 
                      width: `${(disease.cases / totalCases) * 100}%`,
                      background: `linear-gradient(90deg, ${GRADIENTS[index % GRADIENTS.length][0]}, ${GRADIENTS[index % GRADIENTS.length][1]})`
                    }}
                  ></div>
                </div>
              </div>
            ))}
          </div>
        </div>
        </>
        )}
      </div>
    </div>
  );
};

export default AdminDashboard;