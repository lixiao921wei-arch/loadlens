// Deterministic mock Hevy-shaped data: 12 weeks, 4 sessions/week.
// Built-in story: back/hamstrings under-trained, bench plateaued, squat progressing.
const TEMPLATES = {
  T_BENCH: { title: 'Bench Press (Barbell)', primary_muscle_group: 'chest' },
  T_OHP: { title: 'Overhead Press (Barbell)', primary_muscle_group: 'shoulders' },
  T_ROW: { title: 'Bent Over Row (Barbell)', primary_muscle_group: 'back' },
  T_SQUAT: { title: 'Squat (Barbell)', primary_muscle_group: 'quadriceps' },
  T_RDL: { title: 'Romanian Deadlift (Barbell)', primary_muscle_group: 'hamstrings' },
  T_CURL: { title: 'Bicep Curl (Dumbbell)', primary_muscle_group: 'biceps' },
  T_PUSHDOWN: { title: 'Triceps Pushdown', primary_muscle_group: 'triceps' },
  T_CALF: { title: 'Standing Calf Raise', primary_muscle_group: 'calves' },
};
function sets(weight, reps, n) {
  return Array.from({ length: n }, () => ({ weight_kg: weight, reps, type: 'normal' }));
}
function mockWorkouts(now = Date.now()) {
  const out = [];
  for (let week = 11; week >= 0; week--) {
    const base = now - week * 7 * 864e5;
    const progress = 11 - week;
    const day = (offset, title, exercises) => out.push({
      id: `mock-${week}-${offset}`, title,
      start_time: new Date(base - offset * 864e5).toISOString(), exercises });
    const ex = (id, w, r, n) => ({ title: TEMPLATES[id].title, exercise_template_id: id, sets: sets(w, r, n) });
    // Push: bench stuck at 80kg x5 for the last 8 weeks (plateau), lots of chest/triceps
    day(6, 'Push', [ex('T_BENCH', progress < 4 ? 72.5 + progress * 2.5 : 80, 5, 4),
      ex('T_OHP', 40 + Math.floor(progress / 3) * 2.5, 8, 3), ex('T_PUSHDOWN', 30, 12, 3)]);
    // Pull: only every other week, few back sets (under-trained)
    if (week % 2 === 0) day(4, 'Pull', [ex('T_ROW', 60, 8, 3), ex('T_CURL', 14, 10, 3)]);
    // Legs: squat progressing steadily, hamstrings almost never
    day(2, 'Legs', [ex('T_SQUAT', 90 + progress * 2.5, 5, 4), ex('T_CALF', 60, 12, 3),
      ...(week % 4 === 0 ? [ex('T_RDL', 70, 8, 2)] : [])]);
    day(0, 'Upper pump', [ex('T_BENCH', 60, 10, 3), ex('T_PUSHDOWN', 32.5, 12, 3), ex('T_CURL', 16, 10, 2)]);
  }
  return out.sort((a, b) => new Date(b.start_time) - new Date(a.start_time));
}
module.exports = { TEMPLATES, mockWorkouts };
