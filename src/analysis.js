// LoadLens analysis engine — pure functions, works on Hevy-shaped workouts.
// Workout: {id,title,start_time,exercises:[{title,exercise_template_id,sets:[{weight_kg,reps,type}]}]}
// Template map: {templateId: {primary_muscle_group, title}}

const MUSCLE_TARGET = { chest: 12, back: 14, quadriceps: 12, hamstrings: 8, glutes: 8, shoulders: 10, biceps: 6, triceps: 6, calves: 4, abdominals: 4 };
const e1rm = (w, r) => (w > 0 && r > 0 ? w * (1 + r / 30) : 0); // Epley

function weeklySetsByMuscle(workouts, templates, weeks = 4, now = Date.now()) {
  const since = now - weeks * 7 * 864e5;
  const sets = {};
  for (const w of workouts) {
    if (new Date(w.start_time).getTime() < since) continue;
    for (const ex of w.exercises || []) {
      const muscle = templates[ex.exercise_template_id]?.primary_muscle_group || 'other';
      const hard = (ex.sets || []).filter(s => s.type !== 'warmup').length;
      sets[muscle] = (sets[muscle] || 0) + hard;
    }
  }
  return Object.entries(MUSCLE_TARGET).map(([muscle, target]) => {
    const perWeek = +(((sets[muscle] || 0) / weeks)).toFixed(1);
    const ratio = +(perWeek / target).toFixed(2);
    return { muscle, setsPerWeek: perWeek, target, ratio,
      status: ratio < 0.6 ? 'under' : ratio > 1.4 ? 'over' : 'balanced' };
  }).sort((a, b) => a.ratio - b.ratio);
}

function plateauReport(workouts, minSessions = 6) {
  const byEx = {};
  for (const w of [...workouts].sort((a, b) => new Date(a.start_time) - new Date(b.start_time))) {
    for (const ex of w.exercises || []) {
      const best = Math.max(0, ...(ex.sets || []).map(s => e1rm(s.weight_kg || 0, s.reps || 0)));
      if (!best) continue;
      (byEx[ex.title] ||= []).push({ date: w.start_time, templateId: ex.exercise_template_id, e1rm: +best.toFixed(1),
        topWeight: Math.max(...ex.sets.map(s => s.weight_kg || 0)) });
    }
  }
  return Object.entries(byEx).filter(([, s]) => s.length >= minSessions).map(([exercise, s]) => {
    const recent = s.slice(-6), earlier = s.slice(-12, -6);
    const avg = a => a.reduce((x, y) => x + y.e1rm, 0) / a.length;
    const changePct = earlier.length ? +(((avg(recent) - avg(earlier)) / avg(earlier)) * 100).toFixed(1) : null;
    const lastDate = new Date(s[s.length - 1].date);
    const daysSince = Math.floor((Date.now() - lastDate) / 864e5);
    return { exercise, exerciseTemplateId: s[s.length - 1].templateId || null, sessions: s.length, bestE1rm: Math.max(...s.map(x => x.e1rm)),
      recentE1rm: recent[recent.length - 1].e1rm, changePct, daysSince,
      status: daysSince > 21 ? 'not-trained-recently'
        : changePct !== null && changePct < 1 ? 'plateau'
        : changePct !== null && changePct > 3 ? 'progressing' : 'steady',
      series: s.slice(-12).map(x => x.e1rm) };
  }).sort((a, b) => (a.changePct ?? 99) - (b.changePct ?? 99));
}

function loadTrend(workouts, weeks = 8, now = Date.now()) {
  const buckets = Array(weeks).fill(0);
  for (const w of workouts) {
    const ageWeeks = Math.floor((now - new Date(w.start_time)) / (7 * 864e5));
    if (ageWeeks < 0 || ageWeeks >= weeks) continue;
    let vol = 0;
    for (const ex of w.exercises || []) for (const s of ex.sets || [])
      if (s.type !== 'warmup') vol += (s.weight_kg || 0) * (s.reps || 0);
    buckets[weeks - 1 - ageWeeks] += vol;
  }
  const chronic = buckets.slice(0, -1).reduce((a, b) => a + b, 0) / Math.max(1, weeks - 1);
  const acute = buckets[buckets.length - 1];
  return { weeklyVolumeKg: buckets.map(Math.round),
    acuteChronicRatio: chronic ? +(acute / chronic).toFixed(2) : null,
    note: 'Volume ratio is a rough load signal, not a medical or readiness measure.' };
}

// Next-session prescription: cover the two most under-trained muscles,
// progress plateaued lifts by +1 rep target instead of load, deload if load spiked.
function representativeExercise(muscle, workouts, templates) {
  const counts = {};
  for (const w of workouts || []) for (const ex of w.exercises || []) {
    if (templates[ex.exercise_template_id]?.primary_muscle_group !== muscle) continue;
    const k = ex.exercise_template_id;
    counts[k] = counts[k] || { exercise: ex.title, exerciseTemplateId: k, n: 0 };
    counts[k].n++;
  }
  const used = Object.values(counts).sort((a, b) => b.n - a.n)[0];
  if (used) return used;
  const entry = Object.entries(templates || {}).find(([, t]) => t.primary_muscle_group === muscle);
  return entry ? { exercise: entry[1].title, exerciseTemplateId: entry[0] } : { exercise: null, exerciseTemplateId: null };
}

function nextSession(balance, plateaus, load, lastTopWeights = {}, workouts = [], templates = {}) {
  const under = balance.filter(b => b.status === 'under');
  const focus = (under.filter(b => b.setsPerWeek > 0).length ? under.filter(b => b.setsPerWeek > 0) : under).slice(0, 2);
  const deload = load.acuteChronicRatio !== null && load.acuteChronicRatio > 1.5;
  const items = [];
  for (const f of focus) { const rep = representativeExercise(f.muscle, workouts, templates);
    items.push({ muscle: f.muscle, exercise: rep.exercise, exerciseTemplateId: rep.exerciseTemplateId, sets: 3, repRange: '8-12',
    why: `${f.muscle} averaged ${f.setsPerWeek} hard sets/week vs a ${f.target}-set reference (${Math.round(f.ratio * 100)}%).` }); }
  for (const p of plateaus.filter(p => p.status === 'plateau').slice(0, 2))
    items.push({ exercise: p.exercise, exerciseTemplateId: p.exerciseTemplateId, sets: 3, repRange: '6-8',
      suggestedWeightKg: lastTopWeights[p.exercise] || null,
      why: `Estimated 1RM moved ${p.changePct}% across the last 12 sessions — hold load, chase +1 rep per set before adding weight.` });
  return { deloadSuggested: deload,
    headline: deload ? 'Load spiked — make the next session a lighter technique day.'
      : focus.length ? `Next session: bring up ${focus.map(f => f.muscle).join(' and ')}.`
      : 'Balance looks fine — progress your main lifts.',
    items,
    disclaimer: 'Suggestion from your log only. Not medical advice; adjust to how you feel.' };
}

function analyze(workouts, templates) {
  const balance = weeklySetsByMuscle(workouts, templates);
  const plateaus = plateauReport(workouts);
  const load = loadTrend(workouts);
  const lastTop = {};
  for (const w of workouts) for (const ex of w.exercises || [])
    lastTop[ex.title] = Math.max(lastTop[ex.title] || 0, ...(ex.sets || []).map(s => s.weight_kg || 0));
  return { workoutCount: workouts.length, balance, plateaus, load,
    prescription: nextSession(balance, plateaus, load, lastTop, workouts, templates) };
}
module.exports = { analyze, weeklySetsByMuscle, plateauReport, loadTrend, nextSession, e1rm };

// Build the exact POST /v1/routines payload from a prescription.
// Items without a real Hevy template id are dropped, never invented.
function buildRoutine(prescription, title = 'LoadLens next session') {
  const exercises = (prescription.items || [])
    .filter(i => i.exerciseTemplateId)
    .map(i => {
      const [start, end] = String(i.repRange || '8-12').split('-').map(Number);
      return {
        exercise_template_id: i.exerciseTemplateId,
        superset_id: null,
        rest_seconds: 120,
        notes: i.why || '',
        sets: Array.from({ length: i.sets || 3 }, () => ({
          type: 'normal',
          weight_kg: i.suggestedWeightKg ?? null,
          reps: null,
          rep_range: { start: start || 8, end: end || start || 12 },
        })),
      };
    });
  return { title, notes: prescription.headline || '', exercises };
}
module.exports.buildRoutine = buildRoutine;
module.exports.representativeExercise = representativeExercise;
