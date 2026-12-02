import { advanceShift, assignTeams, availableTeams, registerRequestBlock, requestClinicRegister, respond } from '../src/sim.js';

export function planClinicTransfer(state, clinic, donorRule) {
  if (availableTeams(state)) return { leavesCaseUnstaffed: false };
  const staffedCases = state.assessments.filter(({ districtId }) =>
    districtId !== clinic.districtId && state.assignments[districtId] > 0);
  const staffedDistricts = Object.keys(state.assignments).filter((id) =>
    id !== clinic.districtId && state.assignments[id] > 0);
  const idleDonor = staffedDistricts.find((id) =>
    !staffedCases.some(({ districtId }) => districtId === id));
  const sharedDonor = staffedCases.find(({ districtId }) => state.assignments[districtId] > 1);

  const donorId = donorRule === 'Case first'
    ? staffedCases[0]?.districtId ?? staffedDistricts[0]
    : idleDonor ?? sharedDonor?.districtId ?? staffedCases[0]?.districtId;
  const donorCase = staffedCases.find(({ districtId }) => districtId === donorId);
  return { donorId, donorCase, leavesCaseUnstaffed: Boolean(donorCase && state.assignments[donorId] === 1) };
}

function replay(state, clinic, plan, buy) {
  const tracked = plan.donorCase ? [clinic, plan.donorCase].sort((a, b) => a.deadline - b.deadline) : [clinic];
  const outcomes = new Map();

  if (buy) {
    state = requestClinicRegister(state, clinic.id);
  } else {
    if (plan.donorId) state = assignTeams(state, plan.donorId, -1);
    state = assignTeams(state, clinic.districtId, 1);
  }

  const lastDeadline = tracked.at(-1).deadline;
  while (state.shift < lastDeadline) {
    for (const { id } of tracked) {
      const current = state.assessments.find((item) => item.id === id);
      if (current?.confidence >= 74) state = respond(state, id, 'broad');
    }
    state = advanceShift(state);
    for (const event of state.report.events) {
      if (event.type === 'outcome' && tracked.some(({ id }) => id === event.caseId)) {
        outcomes.set(event.caseId, event);
      }
    }
  }
  if (outcomes.size !== tracked.length) throw new Error(`Incomplete paired replay for ${clinic.id}`);

  return {
    shift: state.shift, budget: state.budget, trust: state.trust,
    clinicOutcome: outcomes.get(clinic.id), donorOutcome: outcomes.get(plan.donorCase?.id),
  };
}

export function compareClinicStaffing(opening, clinic, donorRule) {
  const plan = planClinicTransfer(opening, clinic, donorRule);
  const bought = plan.leavesCaseUnstaffed && !registerRequestBlock(opening, clinic);
  const baseline = replay(opening, clinic, plan, false);
  return { plan, bought, baseline, conditional: bought ? replay(opening, clinic, plan, true) : baseline };
}
