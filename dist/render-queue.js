// Give immediate control/readout changes a paint before decorative work.
// Repeated input replaces pending work; jobs read the latest application state.
const jobs = new Map();
let scheduled = false;
export function afterFeedbackPaint(key, job) {
  jobs.set(key, job);
  if (scheduled) return;
  scheduled = true;
  requestAnimationFrame(() => requestAnimationFrame(() => {
    scheduled = false;
    const batch = [...jobs.values()];
    jobs.clear();
    for (const run of batch) run();
  }));
}
