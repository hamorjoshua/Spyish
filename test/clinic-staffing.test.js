import test from 'node:test';
import assert from 'node:assert/strict';
import { advanceShift, assignTeams, newGame } from '../src/sim.js';
import { compareClinicStaffing, firstDesksDisagree, planClinicTransfer, replayClinic } from '../scripts/clinic-staffing.js';

function clinicOpening() {
  let state = newGame(0);
  while (state.shift < 41) state = advanceShift(state);
  state = assignTeams(assignTeams(state, 'easthaven', -1), 'crown-hill', 1);
  return state;
}

test('the transfer plans use a free team, and protecting staffing avoids emptying a case', () => {
  const opening = clinicOpening();
  const clinic = opening.assessments.find(({ id }) => id === 'north-ward-41');

  const free = assignTeams(opening, 'halcyon', -1);
  for (const rule of ['Case first', 'Protect staffing']) {
    const plan = planClinicTransfer(free, clinic, rule);
    assert.equal(plan.donorId, undefined);
    assert.equal(plan.leavesCaseUnstaffed, false);
  }

  const legacy = planClinicTransfer(opening, clinic, 'Case first');
  assert.equal(legacy.donorCase.id, 'crown-hill-40');
  assert.equal(legacy.leavesCaseUnstaffed, true);
  const safe = compareClinicStaffing(opening, clinic, 'Protect staffing');
  assert.equal(safe.plan.donorId, 'halcyon');
  assert.equal(safe.bought, false);
  assert.deepEqual(safe.conditional, safe.baseline);

  const shared = assignTeams(assignTeams(opening, 'halcyon', -1), 'crown-hill', 1);
  const staffed = planClinicTransfer(shared, clinic, 'Protect staffing');
  assert.equal(staffed.donorCase.id, 'crown-hill-40');
  assert.equal(staffed.leavesCaseUnstaffed, false);
});

test('paired replays preserve the opening and resolve both original cases even if the donor is due later', () => {
  const opening = assignTeams(assignTeams(clinicOpening(), 'halcyon', -1), 'north-ward', 1);
  const clinic = opening.assessments.find(({ id }) => id === 'north-ward-41');
  const donor = opening.assessments.find(({ id }) => id === 'crown-hill-40');
  donor.deadline = clinic.deadline + 1;
  const original = structuredClone(opening);

  const result = compareClinicStaffing(opening, clinic, 'Protect staffing');
  assert.equal(result.bought, true);
  for (const replay of [result.baseline, result.conditional]) {
    assert.equal(replay.shift, donor.deadline);
    assert.equal(replay.clinicOutcome.caseId, clinic.id);
    assert.equal(replay.clinicOutcome.shift, clinic.deadline);
    assert.equal(replay.donorOutcome.caseId, donor.id);
    assert.equal(replay.donorOutcome.shift, donor.deadline);
  }
  assert.deepEqual(opening, original);

  assert.equal(compareClinicStaffing({ ...opening, budget: 0 }, clinic, 'Protect staffing').bought, false);
});

test('the disagreement rule buys only on opposing first desk reports with time for a reply', () => {
  let state = newGame(0);
  while (state.shift < 41) state = advanceShift(state);
  const agreed = state.assessments.find(({ id }) => id === 'north-ward-41');
  assert.deepEqual(replayClinic(state, agreed, {}, 'Buy on disagreement'), replayClinic(state, agreed, {}, 'Wait'));

  while (state.shift < 77) state = advanceShift(state);
  const clinic = state.assessments.find(({ id }) => id === 'north-ward-77');
  const snapshot = structuredClone(state);
  const first = advanceShift(state).assessments.find(({ id }) => id === clinic.id);
  assert.equal(firstDesksDisagree(first, 78), true);
  assert.equal(firstDesksDisagree(first, 79), false);
  const oneDesk = { ...first, evidence: first.evidence.filter((e) => e.family !== 'field-1') };
  assert.equal(firstDesksDisagree(oneDesk, 78), false);
  const selective = replayClinic(state, clinic, {}, 'Buy on disagreement');
  assert.equal(selective.purchaseShift, 78);
  assert.equal(selective.clinicOutcome.caseId, clinic.id);
  assert.equal(selective.shift, clinic.deadline);
  assert.deepEqual(state, snapshot);

  const tooLate = structuredClone(state);
  const shortCase = tooLate.assessments.find(({ id }) => id === clinic.id);
  shortCase.deadline = 79;
  assert.equal(replayClinic(tooLate, shortCase, {}, 'Buy on disagreement').purchaseShift, null);
});
