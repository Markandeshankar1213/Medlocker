import { parseDosageSchedule } from '../utils/dosageHelpers';

/**
 * Compact visual dosage schedule (🌅 Morning / ☀️ Afternoon / 🌙 Night + meal timing)
 * designed so low-literacy patients can understand medicine timing at a glance.
 */
const DosageVisual = ({ dosage, showHindi = true, className = '' }) => {
  const schedule = parseDosageSchedule(dosage);
  if (!schedule) return null;

  return (
    <div className={`flex flex-wrap items-center gap-1.5 ${className}`}>
      {schedule.slots.map((slot) => {
        const active = slot.dose && slot.dose !== 0;
        return (
          <span
            key={slot.key}
            title={`${slot.label}: ${active ? slot.dose : 'None'}`}
            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold border ${
              active
                ? slot.key === 'morning'
                  ? 'bg-amber-50 border-amber-300 text-amber-800'
                  : slot.key === 'afternoon'
                    ? 'bg-orange-50 border-orange-300 text-orange-800'
                    : 'bg-indigo-50 border-indigo-200 text-indigo-800'
                : 'bg-slate-50 border-slate-200 text-slate-400'
            }`}
          >
            <span aria-hidden="true">{slot.icon}</span>
            <span>{showHindi ? slot.hiLabel : slot.label}</span>
            <span className={active ? 'font-extrabold text-slate-900' : 'opacity-60'}>
              {active ? slot.dose : '0'}
            </span>
          </span>
        );
      })}

      {schedule.meal && (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-emerald-50 border border-emerald-200 text-emerald-800">
          <span aria-hidden="true">{schedule.meal.icon}</span>
          <span>{showHindi ? schedule.meal.hiLabel : schedule.meal.label}</span>
        </span>
      )}
    </div>
  );
};

export default DosageVisual;
