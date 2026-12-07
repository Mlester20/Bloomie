// How a logged day is written out. Today, the editor and the calendar all use these words.

/** The position is the stored value. */
export const FLOW_LABELS = ['None', 'Spotting', 'Light', 'Medium', 'Heavy'];
export const CLOT_LABELS = ['None', 'Small / Few', 'Many / Large'];

export const NOT_LOGGED = 'Not logged';

interface LoggedValues {
  flow: number | null;
  padsUsed: number;
  clots: number | null;
  pain: number | null;
  symptomIds: number[];
}

export function hasEntries(log: LoggedValues): boolean {
  return (
    log.flow !== null ||
    log.padsUsed > 0 ||
    log.clots !== null ||
    log.pain !== null ||
    log.symptomIds.length > 0
  );
}

export function describeDay(log: LoggedValues, symptoms: { id: number; label: string }[]) {
  const flow = log.flow === null ? NOT_LOGGED : FLOW_LABELS[log.flow];
  const pads = `${log.padsUsed} ${log.padsUsed === 1 ? 'Pad' : 'Pads'}`;
  const names = symptoms.filter((s) => log.symptomIds.includes(s.id)).map((s) => s.label);

  return {
    // Pads are a counter, so with no flow and none counted there is nothing to report.
    flowAndPads: log.flow === null && log.padsUsed === 0 ? NOT_LOGGED : `${flow} • ${pads}`,
    clots: log.clots === null ? NOT_LOGGED : CLOT_LABELS[log.clots],
    pain: log.pain === null ? NOT_LOGGED : `${log.pain}/10`,
    symptoms: names.length === 0 ? NOT_LOGGED : names.join(', '),
  };
}
