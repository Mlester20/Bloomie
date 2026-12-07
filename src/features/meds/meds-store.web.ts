// Web is a layout preview only: everything is in memory. This must not import anything that loads
// expo-sqlite.
import type { Medication, MedicationInput } from '@/db/repositories/medications';
import { toLocalDate } from '@/domain/dates';
import { dosesAfterSwitch, missingDoses, nextKey, shiftedDueAt, type Dose } from '@/domain/doses';

import type { MedsStore } from './meds-store';

let medications: (Medication & { createdAt: number })[] = [];
let doses: Dose[] = [];
let lastId = 0;

function fields(input: MedicationInput) {
  return {
    name: input.name.trim(),
    category: input.category ?? 'other',
    doseText: input.doseText?.trim() || null,
    schedule: input.schedule ?? 'twice_daily',
    dose1Minute: input.dose1Minute,
    autoShift: input.autoShift ?? true,
    remindersEnabled: input.remindersEnabled ?? true,
  } as const;
}

function insert(medicationId: number, added: ReturnType<typeof missingDoses>) {
  for (const dose of added) {
    const exists = doses.some(
      (d) => d.medicationId === medicationId && d.date === dose.date && d.slot === dose.slot,
    );
    if (!exists) {
      doses.push({ ...dose, id: ++lastId, medicationId, dueAt: dose.baseDueAt, takenAt: null });
    }
  }
}

const find = (id: number) => doses.find((dose) => dose.id === id);

function nextOf(dose: Dose) {
  const key = nextKey(dose, dose.schedule);
  return doses.find(
    (d) => d.medicationId === dose.medicationId && d.date === key.date && d.slot === key.slot,
  );
}

const store: MedsStore = {
  async load(from, to, now) {
    for (const medication of medications.filter((m) => m.archivedAt === null)) {
      const dates = doses.filter((d) => d.medicationId === medication.id).map((d) => d.date);
      const latest = dates.sort().at(-1) ?? null;
      insert(medication.id, missingDoses(medication, latest, toLocalDate(new Date(now))));
    }
    return {
      // The priority medication first, as the database query does.
      medications: medications
        .map((m) => ({ ...m }))
        .sort((a, b) => Number(b.isPriority) - Number(a.isPriority) || a.id - b.id),
      doses: doses.filter((d) => d.date >= from && d.date <= to).map((d) => ({ ...d })),
    };
  },
  async add(input) {
    const id = ++lastId;
    medications.push({
      ...fields(input),
      id,
      isPriority: false,
      archivedAt: null,
      createdAt: Date.now(),
    });
    return id;
  },
  async save(id, input) {
    const medication = medications.find((m) => m.id === id);
    if (!medication) return;
    const switched = medication.schedule !== (input.schedule ?? 'twice_daily');
    Object.assign(medication, fields(input));
    if (switched) {
      const now = Date.now();
      doses = doses.filter((d) => d.medicationId !== id || d.takenAt !== null || d.dueAt <= now);
      insert(id, dosesAfterSwitch(doses.filter((d) => d.medicationId === id), medication, now));
    }
  },
  async setPriority(id) {
    for (const medication of medications) medication.isPriority = medication.id === id;
  },
  async archive(id) {
    const medication = medications.find((m) => m.id === id);
    if (medication) Object.assign(medication, { archivedAt: Date.now(), isPriority: false });
    doses = doses.filter(
      (d) => d.medicationId !== id || d.takenAt !== null || d.dueAt <= Date.now(),
    );
  },
  async mark(doseId, takenAt) {
    const dose = find(doseId);
    if (!dose || dose.takenAt !== null) return;
    dose.takenAt = takenAt;
    const autoShift = medications.find((m) => m.id === dose.medicationId)?.autoShift ?? false;
    const next = nextOf(dose) ?? null;
    const dueAt = shiftedDueAt(autoShift && dose.schedule === 'twice_daily', next, takenAt);
    if (next && dueAt !== null) next.dueAt = dueAt;
  },
  async undo(doseId) {
    const dose = find(doseId);
    if (!dose) return;
    dose.takenAt = null;
    const next = nextOf(dose);
    if (next) next.dueAt = next.baseDueAt;
  },
};

export function useMedsStore(): MedsStore {
  return store;
}
