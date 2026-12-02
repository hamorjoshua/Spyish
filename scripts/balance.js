import { advanceShift, assignTeams, availableTeams, newGame, registerRequestBlock, requestClinicRegister, respond, responseOptions } from '../src/sim.js';
import { compareClinicStaffing } from './clinic-staffing.js';

function staffOpenCases(state) {
  for (const [district, teams] of Object.entries(state.assignments)) {
    for (let i = 0; i < teams; i++) state = assignTeams(state, district, -1);
  }
  const cases = [...state.assessments].sort((a, b) => a.deadline - b.deadline);
  for (let i = 0; cases.length && availableTeams(state) > 0; i++) {
    state = assignTeams(state, cases[i % cases.length].districtId, 1);
  }
  return state;
}

function simulate(strategy) {
  let state = newGame(0);
  const cases = new Set();
  const incidents = new Set();
  let advisories = 0;
  const samples = [];
  for (;;) {
    for (const assessment of state.assessments) {
      cases.add(assessment.id);
      incidents.add(assessment.title);
    }
    if (state.shift === 1 || state.shift % 50 === 0) {
      samples.push({ strategy, shift: state.shift, budget: state.budget, trust: state.trust,
        cases: cases.size, incidents: incidents.size, advisories });
    }
    if (state.shift === 200) return samples;
    if (strategy === 'Dismiss') {
      for (const { id } of state.assessments) state = respond(state, id, 'dismiss');
    }
    if (strategy === 'Fixed desks' || strategy === 'Move desks') {
      for (const { id, confidence } of state.assessments) {
        if (confidence < 85) continue;
        const next = respond(state, id, 'broad');
        if (next !== state) advisories++;
        state = next;
      }
      if (strategy === 'Move desks' || state.shift === 1) state = staffOpenCases(state);
    }
    state = advanceShift(state);
  }
}

// Compare whole-network resources at the deadline, including the district that lost a team.
function replayCase(state, assessment, policy) {
  const { id, districtId, deadline } = assessment;
  if (policy === 'Move one team') {
    const staffed = state.assessments.find((a) => a.districtId !== districtId && state.assignments[a.districtId]);
    const donor = staffed?.districtId ?? Object.keys(state.assignments).find((d) => d !== districtId && state.assignments[d]);
    state = assignTeams(assignTeams(state, donor, -1), districtId, 1);
  } else if (policy === 'Reserve now') {
    state = respond(state, id, 'narrow');
  } else if (policy === 'Buy record') {
    state = requestClinicRegister(state, id);
  }
  while (state.shift < deadline) {
    const current = state.assessments.find((item) => item.id === id);
    if (current?.confidence >= 74) state = respond(state, id, 'broad');
    state = advanceShift(state);
  }
  return { budget: state.budget, trust: state.trust };
}

function recordResult(totals, coverage, comparison, result, baseline) {
  const key = coverage + comparison;
  const row = totals.get(key) ?? { coverage, comparison, cases: 0, budgetDelta: 0, trustDelta: 0, better: 0, worse: 0, tied: 0, mixed: 0 };
  const budget = result.budget - baseline.budget;
  const trust = result.trust - baseline.trust;
  row.cases++;
  row.budgetDelta += budget;
  row.trustDelta += trust;
  if (!budget && !trust) row.tied++;
  else if (budget >= 0 && trust >= 0) row.better++;
  else if (budget <= 0 && trust <= 0) row.worse++;
  else row.mixed++;
  totals.set(key, row);
  return row;
}

const missed = (outcome) => Number(outcome?.confirmed === true && outcome.choice === 'dismiss');
const falseAlert = (outcome) => Number(outcome?.confirmed === false && outcome.choice === 'broad');

function recordStaffing(totals, state, clinic, coverage) {
  const caseFirst = compareClinicStaffing(state, clinic, 'Case first');
  const protectCases = compareClinicStaffing(state, clinic, 'Protect staffing');
  for (const [rule, { baseline, bought, conditional }] of [['Case first', caseFirst], ['Protect staffing', protectCases]]) {
    const row = recordResult(totals, coverage, rule, conditional, baseline);
    row.registers = (row.registers ?? 0) + Number(bought);
    row.clinicMissed = (row.clinicMissed ?? 0) + missed(conditional.clinicOutcome) - missed(baseline.clinicOutcome);
    row.donorMissed = (row.donorMissed ?? 0) + missed(conditional.donorOutcome) - missed(baseline.donorOutcome);
    row.clinicFalseAlerts = (row.clinicFalseAlerts ?? 0) + falseAlert(conditional.clinicOutcome) - falseAlert(baseline.clinicOutcome);
    row.donorFalseAlerts = (row.donorFalseAlerts ?? 0) + falseAlert(conditional.donorOutcome) - falseAlert(baseline.donorOutcome);
  }
}

function compareOpenings(ferries, clinics, staffing, seed, moveClinicTeams) {
  let state = newGame(0);
  if (seed !== undefined) state.seed = seed;
  if (moveClinicTeams) {
    for (const district of ['breakwater', 'twinbridge']) {
      state = assignTeams(assignTeams(state, 'north-ward', -1), district, 1);
    }
  }
  while (state.shift <= 200) {
    for (const incident of state.assessments) {
      if (incident.opened !== state.shift || incident.deadline > 200) continue;
      if (!moveClinicTeams && incident.watch && (seed === undefined || state.shift > 1)) {
        const wait = replayCase(state, incident, 'Wait');
        for (const policy of ['Move one team', 'Reserve now']) {
          if (policy === 'Reserve now' && responseOptions(state, incident.id).find(({ id }) => id === 'narrow').disabled) continue;
          recordResult(ferries, incident.watch, policy + ' vs wait', replayCase(state, incident, policy), wait);
        }
      }
      if (incident.register && !registerRequestBlock(state, incident)) {
        const coverage = state.assignments['north-ward'] + ' posted';
        const wait = replayCase(state, incident, 'Wait');
        const move = replayCase(state, incident, 'Move one team');
        const buy = replayCase(state, incident, 'Buy record');
        recordResult(clinics, coverage, 'Move vs wait', move, wait);
        recordResult(clinics, coverage, 'Buy vs wait', buy, wait);
        recordResult(clinics, coverage, 'Buy vs move', buy, move);
        recordStaffing(staffing, state, incident, coverage);
      }
    }
    state = advanceShift(state);
  }
}

const ferries = new Map();
const clinics = new Map();
const staffing = new Map();
const sweep = process.argv.includes('--sweep');
const seeds = sweep ? Array.from({ length: 16 }, (_, i) => Math.imul(i + 1, 2654435761) >>> 0) : [undefined];
if (!sweep) console.table(['Ignore', 'Dismiss', 'Fixed desks', 'Move desks'].flatMap(simulate));
for (const seed of seeds) {
  compareOpenings(ferries, clinics, staffing, seed, false);
  compareOpenings(ferries, clinics, staffing, seed, true);
}
console.log('Breakwater ferry');
console.table([...ferries.values()]);
console.log('North Ward clinic');
console.table([...clinics.values()]);
console.log('Conditional register purchase vs always moving a team');
console.table([...staffing.values()].map(({ clinicMissed, donorMissed, clinicFalseAlerts, donorFalseAlerts, ...resources }) => resources));
console.log('Change in outcomes for the original clinic and donor cases');
console.table([...staffing.values()].map(({ coverage, comparison, clinicMissed, donorMissed, clinicFalseAlerts, donorFalseAlerts }) =>
  ({ coverage, comparison, clinicMissed, donorMissed, clinicFalseAlerts, donorFalseAlerts })));
