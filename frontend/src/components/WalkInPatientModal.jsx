import { useState } from 'react';
import { X, UserPlus, AlertCircle, CreditCard } from 'lucide-react';
import { createWalkInPatient } from '../api/patient';

const BLOOD_GROUPS = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'];

const EMPTY_FORM = {
  full_name: '',
  dob: '',
  gender: '',
  blood_group: '',
  allergies: '',
  emergency_contact: ''
};

/**
 * Clinic-assisted Walk-in Patient registration modal.
 * Lets approved doctors register patients who have no email, password, or smartphone,
 * then immediately print their wallet-sized MedLocker QR Health Card.
 */
const WalkInPatientModal = ({ isOpen, onClose, onCreated }) => {
  const [form, setForm] = useState(EMPTY_FORM);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  if (!isOpen) return null;

  const handleClose = () => {
    setForm(EMPTY_FORM);
    setError('');
    onClose?.();
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const cleanedName = form.full_name.trim();
    if (cleanedName.length < 2) {
      setError('Please enter the patient’s full name.');
      return;
    }

    setSubmitting(true);
    setError('');
    try {
      const created = await createWalkInPatient({
        ...form,
        full_name: cleanedName
      });
      setForm(EMPTY_FORM);
      onCreated?.(created);
    } catch (err) {
      setError(err.response?.data?.detail || 'Could not register walk-in patient.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="modal-overlay-glass z-[70]" onClick={handleClose}>
      <div className="modal-glass max-w-lg" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-start justify-between gap-3 mb-5">
          <div className="flex items-center gap-3 min-w-0">
            <div className="p-3 rounded-2xl bg-emerald-500/15 border border-emerald-400/30 text-emerald-300 flex-shrink-0">
              <UserPlus className="w-6 h-6" />
            </div>
            <div className="min-w-0">
              <h2 className="text-lg sm:text-xl font-bold text-white leading-tight">
                Walk-in Patient
              </h2>
              <p className="text-xs text-white/50">
                No email or smartphone needed — creates an instant QR Health Card
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleClose}
            aria-label="Close walk-in registration"
            className="p-2 rounded-xl text-white/50 hover:text-white hover:bg-white/10"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {error && (
            <div className="p-3 rounded-xl bg-red-500/15 border border-red-400/30 text-xs text-red-200 flex items-center gap-2">
              <AlertCircle className="w-4 h-4 flex-shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-white/70 mb-1.5 ml-1">
              Patient Full Name <span className="text-red-400">*</span>
            </label>
            <input
              type="text"
              required
              autoFocus
              placeholder="e.g. Ramesh Kumar"
              className="input-glass text-sm"
              value={form.full_name}
              onChange={(e) => setForm({ ...form, full_name: e.target.value })}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-white/70 mb-1.5 ml-1">
                Date of Birth
              </label>
              <input
                type="date"
                className="input-glass text-sm"
                value={form.dob}
                onChange={(e) => setForm({ ...form, dob: e.target.value })}
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-white/70 mb-1.5 ml-1">
                Gender
              </label>
              <select
                className="input-glass text-sm bg-slate-900"
                value={form.gender}
                onChange={(e) => setForm({ ...form, gender: e.target.value })}
              >
                <option value="">Select</option>
                <option value="Male">Male</option>
                <option value="Female">Female</option>
                <option value="Other">Other</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-white/70 mb-1.5 ml-1">
                Blood Group
              </label>
              <select
                className="input-glass text-sm bg-slate-900"
                value={form.blood_group}
                onChange={(e) => setForm({ ...form, blood_group: e.target.value })}
              >
                <option value="">Select</option>
                {BLOOD_GROUPS.map((bg) => (
                  <option key={bg} value={bg}>
                    {bg}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-white/70 mb-1.5 ml-1">
                Family / Emergency Phone
              </label>
              <input
                type="tel"
                placeholder="Optional phone number"
                className="input-glass text-sm"
                value={form.emergency_contact}
                onChange={(e) => setForm({ ...form, emergency_contact: e.target.value })}
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-white/70 mb-1.5 ml-1">
              Known Allergies
            </label>
            <input
              type="text"
              placeholder="e.g. Penicillin, Sulfa (leave blank if none)"
              className="input-glass text-sm"
              value={form.allergies}
              onChange={(e) => setForm({ ...form, allergies: e.target.value })}
            />
          </div>

          <div className="p-3 rounded-2xl bg-blue-500/10 border border-blue-400/25 text-xs text-blue-200/90 flex items-center gap-2">
            <CreditCard className="w-4 h-4 flex-shrink-0 text-blue-300" />
            <span>
              After saving, the patient’s printable QR Health Card opens automatically so you can hand it to them.
            </span>
          </div>

          <div className="flex flex-col-reverse sm:flex-row gap-3 justify-end pt-2">
            <button type="button" onClick={handleClose} className="btn-glass py-2.5 px-5 text-sm">
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="btn-glass-primary py-2.5 px-5 text-sm"
            >
              {submitting ? (
                <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
              ) : (
                <>
                  <UserPlus className="w-4 h-4" />
                  Register &amp; Open Card
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default WalkInPatientModal;
