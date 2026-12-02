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

export function firstDesksDisagree(clinic, shift) {
  if (shift !== clinic.opened + 1) return false;
  const desk = (family) => clinic.evidence.find((e) => e.shift === shift && e.family === family);
  const a = desk('field-0');
  const b = desk('field-1');
  if (!a || !b) return false;
  return (a.score > 0 && b.score < 0) || (a.score < 0 && b.score > 0);
}

export function replayClinic(state, clinic, plan, action) {
  const tracked = plan.donorCase ? [clinic, plan.donorCase].sort((a, b) => a.deadline - b.deadline) : [clinic];
  const outcomes = new Map();
  let purchaseShift = null;

  if (action === 'Buy now' && !registerRequestBlock(state, clinic)) {
    state = requestClinicRegister(state, clinic.id);
    purchaseShift = state.shift;
  } else if (action === 'Move') {
    if (plan.donorId) state = assignTeams(state, plan.donorId, -1);
    state = assignTeams(state, clinic.districtId, 1);
  }

  const lastDeadline = tracked.at(-1).deadline;
  while (state.shift < lastDeadline) {
    for (const { id } of tracked) {
      const current = state.assessments.find((item) => item.id === id);
      if (current?.confidence >= 74) state = respond(state, id, 'broad');
    }
    const openClinic = state.assessments.find(({ id }) => id === clinic.id);
    if (action === 'Buy on disagreement' && openClinic && firstDesksDisagree(openClinic, state.shift)
      && !registerRequestBlock(state, openClinic)) {
      state = requestClinicRegister(state, clinic.id);
      purchaseShift = state.shift;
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
    shift: state.shift, budget: state.budget, trust: state.trust, purchaseShift,
    clinicOutcome: outcomes.get(clinic.id), donorOutcome: outcomes.get(plan.donorCase?.id),
  };
}

export function compareClinicStaffing(opening, clinic, donorRule) {
  const plan = planClinicTransfer(opening, clinic, donorRule);
  const bought = plan.leavesCaseUnstaffed && !registerRequestBlock(opening, clinic);
  const baseline = replayClinic(opening, clinic, plan, 'Move');
  return { plan, bought, baseline, conditional: bought ? replayClinic(opening, clinic, plan, 'Buy now') : baseline };
}
