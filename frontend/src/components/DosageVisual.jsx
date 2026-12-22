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
                  ? 'bg-amber-500/20 border-amber-400/40 text-amber-200'
                  : slot.key === 'afternoon'
                    ? 'bg-orange-500/20 border-orange-400/40 text-orange-200'
                    : 'bg-indigo-500/25 border-indigo-400/40 text-indigo-200'
                : 'bg-white/5 border-white/10 text-white/30'
            }`}
          >
            <span aria-hidden="true">{slot.icon}</span>
            <span>{showHindi ? slot.hiLabel : slot.label}</span>
            <span className={active ? 'font-extrabold text-white' : 'opacity-60'}>
              {active ? slot.dose : '0'}
            </span>
          </span>
        );
      })}

      {schedule.meal && (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-emerald-500/15 border border-emerald-400/30 text-emerald-200">
          <span aria-hidden="true">{schedule.meal.icon}</span>
          <span>{showHindi ? schedule.meal.hiLabel : schedule.meal.label}</span>
        </span>
      )}
    </div>
  );
};

export default DosageVisual;
