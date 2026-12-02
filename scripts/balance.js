import { advanceShift, assignTeams, availableTeams, newGame, registerRequestBlock, requestClinicRegister, respond, responseOptions } from '../src/sim.js';

import { compareClinicStaffing, replayClinic } from './clinic-staffing.js';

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

function teamDonors(state, target) {
  const staffed = Object.keys(state.assignments).filter((id) => id !== target && state.assignments[id] > 0);
  const open = state.assessments.filter((a) => staffed.includes(a.districtId));
  const regular = open[0]?.districtId ?? staffed[0];
  const idle = staffed.find((district) => !open.some((a) => a.districtId === district));
  const spare = idle ?? staffed.find((district) => state.assignments[district] > 1) ?? regular;
  return { regular, spare };
}

// Compare resources through the last relevant deadline. A borrowed team returns at the clinic deadline.
function replayCase(state, assessment, policy, donor, through = assessment.deadline) {
  const { id, districtId } = assessment;
  if (policy === 'Move one team') {
    state = assignTeams(assignTeams(state, donor, -1), districtId, 1);
  } else if (policy === 'Reserve now') {
    state = respond(state, id, 'narrow');
  } else if (policy === 'Buy record') {
    state = requestClinicRegister(state, id);
  }
  while (state.shift < through) {
    if (state.shift === assessment.deadline && policy === 'Move one team') {
      state = assignTeams(assignTeams(state, districtId, -1), donor, 1);
    }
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

function recordClinicChoice(totals, cohort, choice, run, wait) {
  const row = recordResult(totals, cohort, choice, run, wait);
  row.purchases = (row.purchases ?? 0) + Number(run.purchaseShift !== null);
  row.clinicMissed = (row.clinicMissed ?? 0) + missed(run.clinicOutcome) - missed(wait.clinicOutcome);
  row.clinicFalseAlerts = (row.clinicFalseAlerts ?? 0) + falseAlert(run.clinicOutcome) - falseAlert(wait.clinicOutcome);
  row.donorMissed = (row.donorMissed ?? 0) + missed(run.donorOutcome) - missed(wait.donorOutcome);
  row.donorFalseAlerts = (row.donorFalseAlerts ?? 0) + falseAlert(run.donorOutcome) - falseAlert(wait.donorOutcome);
}

function recordRegisterTiming(totals, state, clinic) {
  const wait = replayClinic(state, clinic, {}, 'Wait');
  const buy = replayClinic(state, clinic, {}, 'Buy now');
  const selective = replayClinic(state, clinic, {}, 'Buy on disagreement');
  recordClinicChoice(totals, 'All two-team openings', 'Buy now vs wait', buy, wait);
  recordClinicChoice(totals, 'All two-team openings', 'Buy on disagreement vs wait', selective, wait);
  if (selective.purchaseShift !== null) {
    recordClinicChoice(totals, 'Purchased after split', 'Buy on disagreement vs wait', selective, wait);
  }
}

function recordStaffing(totals, constrained, state, clinic, coverage) {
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
  if (protectCases.bought) {
    const wait = replayClinic(state, clinic, protectCases.plan, 'Wait');
    recordClinicChoice(constrained, coverage, 'Move vs wait', protectCases.baseline, wait);
    recordClinicChoice(constrained, coverage, 'Buy now vs wait', protectCases.conditional, wait);
  }
}

function compareClinicDonors(state, incident, donors, coverage, results, counts) {
  const donorCase = state.assessments.find((a) => a.districtId === donors.regular);
  const spareCase = state.assessments.find((a) => a.districtId === donors.spare);
  const through = Math.max(incident.deadline, donorCase?.deadline ?? 0, spareCase?.deadline ?? 0);
  const needsCover = donorCase && state.assignments[donors.regular] === 1;
  const noSpare = spareCase && state.assignments[donors.spare] === 1;
  const moved = replayCase(state, incident, 'Move one team', donors.regular, through);
  const bought = needsCover || noSpare ? replayCase(state, incident, 'Buy record', undefined, through) : undefined;
  const selective = needsCover ? bought : moved;
  const spare = donors.regular === donors.spare ? moved : replayCase(state, incident, 'Move one team', donors.spare, through);
  recordResult(results, coverage, 'Selective buy vs regular move', selective, moved);
  recordResult(results, coverage, 'Selective buy vs spare-first move', selective, spare);
  recordResult(results, coverage, 'Buy only if no spare vs spare-first move', noSpare ? bought : spare, spare);
  const row = counts.get(coverage) ?? { coverage, cases: 0, purchased: 0, spareAvailableOnPurchase: 0, donorDueAfterClinic: 0 };
  row.cases++;
  if (needsCover) {
    row.purchased++;
    if (!noSpare) row.spareAvailableOnPurchase++;
  }
  if (through > incident.deadline) row.donorDueAfterClinic++;
  counts.set(coverage, row);
}

function compareOpenings({ ferries, clinics, donorResults, donorCounts, staffing, timing, constrained }, seed, moveClinicTeams) {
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
        const donor = teamDonors(state, incident.districtId).regular;
        for (const policy of ['Move one team', 'Reserve now']) {
          if (policy === 'Reserve now' && responseOptions(state, incident.id).find(({ id }) => id === 'narrow').disabled) continue;
          recordResult(ferries, incident.watch, policy + ' vs wait', replayCase(state, incident, policy, donor), wait);
        }
      }
      if (incident.register && !registerRequestBlock(state, incident)) {
        const coverage = state.assignments['north-ward'] + ' posted';
        const donors = teamDonors(state, incident.districtId);
        const wait = replayCase(state, incident, 'Wait');
        const move = replayCase(state, incident, 'Move one team', donors.regular);
        const buy = replayCase(state, incident, 'Buy record');
        recordResult(clinics, coverage, 'Move vs wait', move, wait);
        recordResult(clinics, coverage, 'Buy vs wait', buy, wait);
        recordResult(clinics, coverage, 'Buy vs move', buy, move);
        compareClinicDonors(state, incident, donors, coverage, donorResults, donorCounts);
        recordStaffing(staffing, constrained, state, incident, coverage);
        if (state.assignments[incident.districtId] === 2) recordRegisterTiming(timing, state, incident);
      }
    }
    state = advanceShift(state);
  }
}

const results = {
  ferries: new Map(), clinics: new Map(), donorResults: new Map(), donorCounts: new Map(),
  staffing: new Map(), timing: new Map(), constrained: new Map(),
};
const sweep = process.argv.includes('--sweep');
const seeds = sweep ? Array.from({ length: 16 }, (_, i) => Math.imul(i + 1, 2654435761) >>> 0) : [undefined];
if (!sweep) console.table(['Ignore', 'Dismiss', 'Fixed desks', 'Move desks'].flatMap(simulate));
for (const seed of seeds) {
  compareOpenings(results, seed, false);
  compareOpenings(results, seed, true);
}
console.log('Breakwater ferry');
console.table([...results.ferries.values()]);
console.log('North Ward clinic');
console.table([...results.clinics.values()]);
console.log('North Ward clinic and donor case deadlines');
console.table([...results.donorCounts.values()]);
console.table([...results.donorResults.values()]);
console.log('Conditional register purchase vs always moving a team');
console.table([...results.staffing.values()].map(({ clinicMissed, donorMissed, clinicFalseAlerts, donorFalseAlerts, ...resources }) => resources));
console.log('Change in outcomes for the original clinic and donor cases');
console.table([...results.staffing.values()].map(({ coverage, comparison, clinicMissed, donorMissed, clinicFalseAlerts, donorFalseAlerts }) =>
  ({ coverage, comparison, clinicMissed, donorMissed, clinicFalseAlerts, donorFalseAlerts })));
console.log('Two-team clinic: timing a purchase against waiting');
console.table([...results.timing.values()].map(({ donorMissed, donorFalseAlerts, ...clinic }) => clinic));
console.log('When every transfer leaves an open case uncovered: alternatives to waiting');
console.table([...results.constrained.values()]);
