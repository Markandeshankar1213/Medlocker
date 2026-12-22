// Common clinical cross-reactivity / drug-class allergy groups
const ALLERGY_GROUPS = [
  {
    triggers: ['penicillin', 'beta-lactam', 'amoxicillin', 'ampicillin'],
    drugs: ['penicillin', 'amoxicillin', 'ampicillin', 'augmentin', 'amoxyclav', 'piperacillin', 'cloxacillin', 'dicloxacillin']
  },
  {
    triggers: ['sulfa', 'sulfonamide', 'sulfamethoxazole', 'cotrimoxazole'],
    drugs: ['sulfa', 'sulfamethoxazole', 'sulfasalazine', 'sulfadiazine', 'bactrim', 'septran', 'cotrimoxazole']
  },
  {
    triggers: ['nsaid', 'aspirin', 'ibuprofen', 'painkiller'],
    drugs: ['aspirin', 'ibuprofen', 'diclofenac', 'naproxen', 'ketorolac', 'mefenamic', 'indomethacin', 'combiflam', 'brufen']
  },
  {
    triggers: ['cephalosporin', 'cefixime', 'ceftriaxone', 'cefuroxime'],
    drugs: ['cefixime', 'ceftriaxone', 'cefuroxime', 'cephalexin', 'cefpodoxime', 'cefadroxil', 'cefotaxime']
  },
  {
    triggers: ['paracetamol', 'acetaminophen', 'tylenol'],
    drugs: ['paracetamol', 'acetaminophen', 'crocin', 'dolo', 'calpol', 'tylenol']
  },
  {
    triggers: ['macrolide', 'azithromycin', 'erythromycin'],
    drugs: ['azithromycin', 'erythromycin', 'clarithromycin', 'azee']
  },
  {
    triggers: ['fluoroquinolone', 'ciprofloxacin', 'ofloxacin', 'levofloxacin'],
    drugs: ['ciprofloxacin', 'ofloxacin', 'levofloxacin', 'moxifloxacin', 'norfloxacin']
  }
];

const IGNORE_TERMS = new Set(['none', 'no', 'nil', 'na', 'n/a', 'nothing', 'unknown', 'not known']);

const parseAllergies = (raw) => {
  if (!raw || typeof raw !== 'string') return [];
  return raw
    .split(/[,;/\n]+|\band\b/gi)
    .map((part) => part.trim())
    .filter((part) => part.length >= 3 && !IGNORE_TERMS.has(part.toLowerCase()));
};

/**
 * Check a list of prescribed medicine objects against a patient's recorded allergies.
 * Returns array of conflicts: { index, medicine, allergy, reason }
 */
export const findAllergyConflicts = (allergiesRaw, medicines = []) => {
  const allergies = parseAllergies(allergiesRaw);
  if (allergies.length === 0) return [];

  const conflicts = [];

  medicines.forEach((medObj, index) => {
    const medName = (medObj?.medicine || '').trim();
    if (medName.length < 3) return;
    const medLower = medName.toLowerCase();

    for (const allergy of allergies) {
      const allergyLower = allergy.toLowerCase();

      // 1. Direct name match
      if (medLower.includes(allergyLower) || allergyLower.includes(medLower)) {
        conflicts.push({
          index,
          medicine: medName,
          allergy,
          reason: `Direct match with recorded allergy "${allergy}".`
        });
        break;
      }

      // 2. Drug-class cross-reactivity match
      const group = ALLERGY_GROUPS.find(
        (g) =>
          g.triggers.some((t) => allergyLower.includes(t)) &&
          g.drugs.some((d) => medLower.includes(d))
      );
      if (group) {
        conflicts.push({
          index,
          medicine: medName,
          allergy,
          reason: `"${medName}" may cross-react with recorded allergy "${allergy}".`
        });
        break;
      }
    }
  });

  return conflicts;
};
