import { useState, useEffect, useCallback, useMemo } from 'react';
import {
  ScrollText,
  RefreshCw,
  Search,
  Pill,
  CheckCircle2,
  ShieldCheck,
  XCircle,
  Clock,
  Activity
} from 'lucide-react';
import useRealtimeUpdates from '../hooks/useRealtimeUpdates';
import { getAuditLogs } from '../api/admin';

const getActionMeta = (action = '') => {
  const upper = action.toUpperCase();
  if (upper.includes('APPROVED')) {
    return { badge: 'badge-glass-success', icon: ShieldCheck, color: 'text-emerald-400' };
  }
  if (upper.includes('REJECTED')) {
    return { badge: 'badge-glass-danger', icon: XCircle, color: 'text-red-400' };
  }
  if (upper.includes('VERIFICATION')) {
    return { badge: 'badge-glass-warning', icon: Clock, color: 'text-amber-300' };
  }
  if (upper.includes('DISPENSED')) {
    return { badge: 'badge-glass-success', icon: CheckCircle2, color: 'text-teal-300' };
  }
  if (upper.includes('PRESCRIPTION') || upper === 'CREATED') {
    return { badge: 'badge-glass-primary', icon: Pill, color: 'text-blue-400' };
  }
  return { badge: 'badge-glass', icon: Activity, color: 'text-white/60' };
};

const AdminAuditLogsPanel = () => {
  const [group, setGroup] = useState('all');
  const [search, setSearch] = useState('');
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const fetchLogs = useCallback(async (selectedGroup = group) => {
    setLoading(true);
    setError('');
    try {
      const data = await getAuditLogs(selectedGroup, 120);
      setLogs(data.items || []);
    } catch {
      setError('Failed to load audit logs.');
    } finally {
      setLoading(false);
    }
  }, [group]);

  useEffect(() => {
    fetchLogs(group);
  }, [group, fetchLogs]);

  // Live refresh on key events
  useRealtimeUpdates((event) => {
    if (
      event?.type === 'prescription_created' ||
      event?.type === 'prescription_dispensed' ||
      event?.type === 'verification_requested' ||
      event?.type === 'verification_updated'
    ) {
      fetchLogs(group);
    }
  });

  const filteredLogs = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return logs;
    return logs.filter(
      (l) =>
        (l.action || '').toLowerCase().includes(q) ||
        (l.actor || '').toLowerCase().includes(q) ||
        (l.details || '').toLowerCase().includes(q)
    );
  }, [logs, search]);

  return (
    <div className="space-y-5">
      {/* Toolbar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          {[
            { id: 'all', label: 'All' },
            { id: 'prescriptions', label: 'Prescriptions' },
            { id: 'dispensed', label: 'Dispensed' },
            { id: 'verifications', label: 'Verifications' }
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setGroup(tab.id)}
              className={`px-3.5 py-2 rounded-2xl text-xs sm:text-sm font-semibold transition-all ${
                group === tab.id
                  ? 'bg-gradient-to-r from-blue-500/70 to-purple-500/70 text-white border border-white/25'
                  : 'bg-white/5 text-white/55 hover:bg-white/10 border border-white/10'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <div className="relative flex-1 md:w-64">
            <Search className="absolute left-3.5 top-2.5 w-4 h-4 text-white/35" />
            <input
              type="text"
              placeholder="Filter actor or details..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="input-glass py-2 pl-10 text-xs sm:text-sm"
            />
          </div>
          <button
            type="button"
            onClick={() => fetchLogs(group)}
            className="btn-glass py-2 px-3.5 text-xs flex-shrink-0"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {/* Content */}
      {loading ? (
        <div className="glass-strong p-12 flex flex-col items-center justify-center">
          <div className="w-10 h-10 rounded-full border-2 border-white/20 border-t-blue-400 animate-spin" />
          <p className="text-sm text-white/45 mt-3">Loading audit logs...</p>
        </div>
      ) : error ? (
        <div className="glass-strong p-8 text-center text-red-300 text-sm">{error}</div>
      ) : filteredLogs.length === 0 ? (
        <div className="glass-strong p-12 text-center">
          <ScrollText className="w-12 h-12 text-white/15 mx-auto mb-3" />
          <h3 className="text-lg font-bold text-white/70">No audit entries found</h3>
          <p className="text-xs text-white/40 mt-1">
            Security &amp; prescription events will appear here automatically.
          </p>
        </div>
      ) : (
        <div className="glass-strong overflow-hidden">
          <div className="divide-y divide-white/5 max-h-[62vh] overflow-y-auto">
            {filteredLogs.map((log) => {
              const meta = getActionMeta(log.action);
              const Icon = meta.icon;
              return (
                <div
                  key={log.id}
                  className="p-4 sm:px-5 flex flex-col sm:flex-row sm:items-center gap-3 hover:bg-white/5 transition-colors"
                >
                  <div className={`p-2.5 rounded-xl bg-white/5 border border-white/10 w-fit flex-shrink-0 ${meta.color}`}>
                    <Icon className="w-4 h-4" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2 mb-1">
                      <span className={`${meta.badge} text-[10px]`}>
                        {log.action}
                      </span>
                      <span className="text-xs text-white/50 font-mono truncate">
                        {log.actor}
                      </span>
                    </div>
                    <p className="text-sm text-white/80 break-words">
                      {log.details || '—'}
                    </p>
                  </div>
                  <span className="text-[11px] text-white/35 flex-shrink-0 font-mono">
                    {log.timestamp
                      ? new Date(log.timestamp).toLocaleString('en-IN', {
                          day: '2-digit',
                          month: 'short',
                          hour: '2-digit',
                          minute: '2-digit'
                        })
                      : '—'}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};

export default AdminAuditLogsPanel;
