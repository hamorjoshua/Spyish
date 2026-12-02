import test from 'node:test';
import assert from 'node:assert/strict';

import {
  ARCHIVE_BRIEF_LIMIT, AWAY_WORK_MS, OFFLINE_LIMIT, DISTRICTS, newGame, advanceShift,
  assignTeams, availableTeams, responseOptions, respond, catchUp, recruitTeam, recruitmentCost,
  CLINIC_REGISTER_COST, requestClinicRegister, CONTACT_COST, retainClinicContact,
} from '../src/sim.js';

const firstCase = 'breakwater-1';
const falseCase = 'halcyon-1';

function until(state, shift) {
  while (state.shift < shift) state = advanceShift(state);
  return state;
}

function moveTeam(state, from, to) {
  return assignTeams(assignTeams(state, from, -1), to, 1);
}

function assessment(state, id) {
  return state.assessments.find((item) => item.id === id);
}

test('launch includes reports from the entire region and a genuinely mixed assessment', () => {
  const state = newGame(0);
  assert.equal(state.shift, 1);
  assert.deepEqual(new Set(state.report.reports.map((report) => report.districtId)), new Set(DISTRICTS.map(({ id }) => id)));
  assert.equal(assessment(state, firstCase).confidence, 53);
  assert.equal(assessment(state, firstCase).deadline, 4);
  assert.deepEqual(state, newGame(0));
});

test('only independent desk observations move confidence, and teams have to come from somewhere', () => {
  const start = newGame(0);
  assert.equal(availableTeams(start), 0);
  assert.equal(assignTeams(start, 'breakwater', 1), start);
  const oneDesk = moveTeam(start, 'north-ward', 'breakwater');
  const twoDesks = moveTeam(oneDesk, 'north-ward', 'breakwater');
  const noEvidence = until(start, 3);
  const observed = advanceShift(oneDesk);
  const corroborated = advanceShift(twoDesks);
  assert.equal(assessment(noEvidence, firstCase).confidence, 53);
  assert.ok(assessment(noEvidence, firstCase).evidence.some((item) => item.source === 'Local press digest'));
  assert.equal(assessment(observed, firstCase).confidence, 78);
  assert.equal(assessment(corroborated, firstCase).confidence, 96);
  assert.equal(assessment(observed, falseCase).confidence, 28);
  assert.ok(observed.report.reports.some((report) => report.districtId === 'breakwater' && report.evidenceId));
  assert.deepEqual(observed.assessments.map(({ id, deadline, truth }) => ({ id, deadline, truth })),
    corroborated.assessments.map(({ id, deadline, truth }) => ({ id, deadline, truth })));
});

test('leaving a case open permits local coordination only if enough evidence arrives', () => {
  const initial = newGame(0);
  const unfollowed = until(initial, 4);
  const followed = until(moveTeam(initial, 'north-ward', 'breakwater'), 4);
  assert.equal(unfollowed.trust, initial.trust - 5);
  assert.equal(followed.trust, initial.trust + 1);
  assert.ok(followed.budget > unfollowed.budget);
  assert.match(followed.report.events.find((item) => item.type === 'outcome').detail, /limited backup/);
  assert.equal(assessment(followed, firstCase), undefined);
});

test('recruitment spends response funding and adds a permanent unassigned team', () => {
  const opening = newGame(0);
  assert.equal(recruitTeam(opening), opening);
  const funded = { ...opening, budget: 700 };
  const expanded = recruitTeam(funded);
  assert.equal(expanded.budget, funded.budget - 150);
  assert.equal(availableTeams(expanded), 1);
  assert.equal(recruitmentCost(expanded), 205);
  assert.equal(advanceShift(expanded).teams, 5);
  const atCap = recruitTeam(recruitTeam(expanded));
  assert.equal(atCap.teams, 7);
  assert.equal(recruitmentCost(atCap), null);
  assert.equal(recruitTeam(atCap), atCap);
});

test('early responses commit budget and receive their real outcomes at the deadline', () => {
  const initial = newGame(0);
  const quiet = respond(initial, firstCase, 'narrow');
  const broad = respond(initial, firstCase, 'broad');
  assert.equal(quiet.budget, initial.budget - 16);
  assert.equal(broad.budget, initial.budget - 66);
  assert.equal(initial.trust, broad.trust);
  assert.equal(responseOptions(broad, firstCase).length, 0);
  assert.equal(respond(broad, firstCase, 'narrow'), broad);
  assert.equal(until(broad, 3).history.some((entry) => entry.type === 'outcome' && entry.districtId === 'breakwater'), false);
  assert.equal(until(quiet, 4).trust, initial.trust + 3);
  assert.equal(until(broad, 4).trust, initial.trust + 8);

  const publishedFalse = until(respond(initial, falseCase, 'broad'), 5);
  const quietFalse = until(respond(initial, falseCase, 'narrow'), 5);
  assert.equal(publishedFalse.trust, quietFalse.trust - 10);
  assert.match(publishedFalse.history.find((entry) => entry.type === 'outcome' && entry.districtId === 'halcyon').title, /report cleared/);
  assert.equal(respond({ ...initial, budget: 2 }, firstCase, 'broad').budget, 2);
});

test('the network continues filing and resolving cases with bounded archives', () => {
  const state = until(newGame(0), 140);
  const resolvedDistricts = new Set(state.history.filter((entry) => entry.type === 'outcome').map((entry) => entry.districtId));
  assert.ok(resolvedDistricts.size >= 4);
  assert.ok(state.history.length <= 72);
  assert.ok(state.assessments.every((item) => item.deadline > state.shift && item.evidence.length <= 16));
  assert.ok(state.report.reports.length);
  assert.ok(state.budget >= 0);
  assert.ok(state.trust >= 0 && state.trust <= 100);
});

test('away work earns briefs at the same wall-clock rate at every live speed, including pause', () => {
  const initial = respond(newGame(0), falseCase, 'narrow');
  for (const speed of [0, 1, 4, 10]) {
    const playing = { ...initial, speed, elapsed: 300 };
    const now = 3 * AWAY_WORK_MS + 200;
    const away = catchUp(playing, now);
    assert.equal(away.blocks, 3);
    assert.equal(away.briefs, 3);
    assert.deepEqual(away.state, {
      ...playing, savedAt: now, liveSpeed: speed || 1,
      awayElapsed: 200, archiveBriefs: 3,
    });
  }
});

test('legacy saves keep their pause intention and new games enable independent away work', () => {
  const { awayEnabled, awayElapsed, archiveBriefs, liveSpeed, ...legacy } = newGame(0);
  const paused = catchUp({ ...legacy, speed: 0 }, AWAY_WORK_MS);
  assert.equal(paused.state.awayEnabled, false);
  assert.equal(paused.briefs, 0);
  const running = catchUp({ ...legacy, speed: 4 }, AWAY_WORK_MS);
  assert.equal(running.state.awayEnabled, true);
  assert.equal(running.state.liveSpeed, 4);
  assert.equal(running.briefs, 1);
  assert.equal(awayEnabled, true);
  assert.equal(catchUp({ ...newGame(0), speed: 0 }, AWAY_WORK_MS).briefs, 1);
});

test('away work keeps partial progress, respects its toggle, and caps each absence and storage', () => {
  const first = catchUp(newGame(0), AWAY_WORK_MS - 10);
  assert.equal(first.briefs, 0);
  assert.equal(first.state.awayElapsed, AWAY_WORK_MS - 10);

  const disabled = catchUp({ ...first.state, awayEnabled: false }, 4 * AWAY_WORK_MS);
  assert.equal(disabled.briefs, 0);
  assert.equal(disabled.state.awayElapsed, AWAY_WORK_MS - 10);

  const next = catchUp({ ...disabled.state, awayEnabled: true }, disabled.state.savedAt + 15);
  assert.equal(next.briefs, 1);
  assert.equal(next.state.awayElapsed, 5);

  const capped = catchUp(next.state, next.state.savedAt + OFFLINE_LIMIT * 2);
  assert.equal(capped.blocks, OFFLINE_LIMIT / AWAY_WORK_MS);
  assert.equal(capped.briefs, ARCHIVE_BRIEF_LIMIT - 1);
  assert.equal(capped.state.archiveBriefs, ARCHIVE_BRIEF_LIMIT);
  assert.equal(capped.state.awayElapsed, 5);

  const stillFull = catchUp(capped.state, capped.state.savedAt + AWAY_WORK_MS);
  assert.equal(stillFull.blocks, 1);
  assert.equal(stillFull.briefs, 0);
  assert.equal(catchUp(stillFull.state, stillFull.state.savedAt).blocks, 0);
});

test('one archive brief strengthens a field report per live shift', () => {
  const start = moveTeam(newGame(0), 'north-ward', 'breakwater');
  const prepared = catchUp(start, 3 * AWAY_WORK_MS).state;
  assert.equal(assessment(prepared, firstCase).confidence, assessment(start, firstCase).confidence);
  const ordinary = advanceShift(start);
  const supported = advanceShift(prepared);
  assert.equal(supported.archiveBriefs, 2);
  assert.equal(assessment(supported, firstCase).confidence, assessment(ordinary, firstCase).confidence + 8);
  assert.equal(assessment(supported, falseCase).confidence, assessment(ordinary, falseCase).confidence);
  assert.match(supported.report.reports.find(({ evidenceId }) => evidenceId?.includes('breakwater-1-2-field-0')).detail, /archive brief/);
});

test('the cargo watch has an opening reservation and requires a team for independent evidence', () => {
  const state = newGame(0);
  assert.equal(assessment(state, firstCase).watch, 'quay');
  const narrow = (s) => responseOptions(s, firstCase).find(({ id }) => id === 'narrow');
  assert.equal(narrow({ ...state, budget: 15 }).disabled, true);
  assert.equal(narrow({ ...state, budget: 16 }).disabled, false);
  assert.equal(narrow(advanceShift(state)).cost, 32);
  const legacy = structuredClone(state);
  delete assessment(legacy, firstCase).watch;
  assert.equal(narrow(legacy).cost, 32);
  assert.equal(assessment(advanceShift(state), firstCase).confidence, 53);
});

test('terminal watch files one independent report before the ferry deadline without player teams', () => {
  let state = newGame(0);
  while (state.shift < 200 && !state.assessments.some((a) => a.watch === 'ferry' && a.opened === state.shift)) {
    state = advanceShift(state);
  }
  const ferry = state.assessments.find((a) => a.watch === 'ferry' && a.opened === state.shift);
  assert.ok(ferry);
  assert.equal(state.assignments.breakwater, 0);
  const next = advanceShift(state);
  const observed = assessment(next, ferry.id);
  assert.ok(next.shift < observed.deadline);
  assert.equal(Math.abs(observed.confidence - ferry.confidence), 32);
  const following = assessment(advanceShift(next), ferry.id);
  assert.equal(following.evidence.filter(({ family }) => family === 'terminal-watch').length, 1);
  assert.equal(following.confidence, observed.confidence);
  assert.equal(responseOptions(state, ferry.id).find(({ id }) => id === 'narrow').cost, 32);
});

test('a clinic booking record costs budget once and arrives on the next live shift without a team', () => {
  const clinicId = 'north-ward-41';
  let opening = until(newGame(0), 41);
  opening = moveTeam(moveTeam(opening, 'north-ward', 'breakwater'), 'north-ward', 'twinbridge');
  const requested = requestClinicRegister(opening, clinicId);
  assert.equal(requested.budget, opening.budget - CLINIC_REGISTER_COST);
  assert.deepEqual(assessment(requested, clinicId).register, { status: 'requested', due: 42 });
  assert.equal(requestClinicRegister(requested, clinicId), requested);
  const restored = catchUp(JSON.parse(JSON.stringify(requested)), AWAY_WORK_MS).state;
  assert.deepEqual(assessment(restored, clinicId).register, assessment(requested, clinicId).register);
  const filed = advanceShift(restored);
  const clinic = assessment(filed, clinicId);
  const entries = clinic.evidence.filter(({ family }) => family === 'clinic-register');
  assert.equal(entries.length, 1);
  assert.equal(entries[0].shift, 42);
  assert.equal(Math.abs(entries[0].score), 32);
  assert.equal(clinic.confidence, assessment(opening, clinicId).confidence + entries[0].score);
  assert.equal(clinic.register.status, 'filed');
  assert.equal(requestClinicRegister(filed, clinicId), filed);
  assert.equal(assessment(advanceShift(filed), clinicId).evidence.filter(({ family }) => family === 'clinic-register').length, 1);
  assert.equal(filed.seed, advanceShift(opening).seed);

  const laterRequest = requestClinicRegister(advanceShift(opening), clinicId);
  assert.equal(assessment(advanceShift(laterRequest), clinicId).register.score, entries[0].score);
});

test('register requests respect the treasury, deadline, prior responses and legacy clinic saves', () => {
  const clinicId = 'north-ward-41';
  const opening = until(newGame(0), 41);
  const poor = { ...opening, budget: CLINIC_REGISTER_COST - 1 };
  assert.equal(requestClinicRegister(poor, clinicId), poor);
  assert.equal(requestClinicRegister({ ...opening, budget: CLINIC_REGISTER_COST }, clinicId).budget, 0);
  const late = until(opening, assessment(opening, clinicId).deadline - 1);
  assert.equal(requestClinicRegister(late, clinicId), late);
  const legacy = structuredClone(opening);
  delete assessment(legacy, clinicId).register;
  assert.equal(requestClinicRegister(legacy, clinicId), legacy);
  assert.equal(assessment(advanceShift(legacy), clinicId).register, undefined);
  const closed = respond(requestClinicRegister(opening, clinicId), clinicId, 'dismiss');
  assert.equal(requestClinicRegister(closed, clinicId), closed);
  assert.equal(closed.budget, opening.budget - CLINIC_REGISTER_COST);
  assert.ok(!advanceShift(closed).report.reports.some(({ title }) => title === 'Municipal booking register'));
});

test('each ferry circular queues one dated lead regardless of the ferry or patient outcome', () => {
  let state = newGame(0);
  const outcomes = new Set();
  for (let i = 0; i < 400; i++) {
    for (const ferry of state.assessments.filter(a => a.watch && a.opened === state.shift)) {
      const leads = state.transportLeads.filter(l => l.notice.caseId === ferry.id);
      assert.equal(leads.length, 1);
      const [lead] = leads;
      assert.equal(lead.notice.id, ferry.evidence[0].family);
      assert.equal(lead.ready, ferry.deadline);
      assert.equal(lead.missedRide || lead.replacementUsed, ferry.truth);
      outcomes.add([ferry.truth, lead.missedRide].join('/'));
    }
    state = advanceShift(state);
  }
  assert.deepEqual(outcomes, new Set(['false/false', 'true/false', 'true/true']));
});

test('a waiting trip survives a busy district, pending response, cooldown and reload', () => {
  let state = newGame(0);
  const lead = state.transportLeads[0];
  assert.equal(lead.replacementUsed, true);
  // Model a save where North Ward already has a case when the notice arrives.
  const existing = { ...state.assessments.find(a => a.districtId === 'halcyon'),
    districtId: 'north-ward', id: 'north-ward-existing', deadline: 7 };
  state.assessments.push(existing);
  state = until(state, 4);
  assert.equal(state.transportLeads[0].notice.id, lead.notice.id);
  state = respond(state, existing.id, 'dismiss');
  state = until(JSON.parse(JSON.stringify(state)), 9);
  assert.equal(state.transportLeads[0].notice.id, lead.notice.id);
  state = advanceShift(state);
  const trip = state.assessments.find(a => a.transport);
  assert.equal(trip.notice.id, lead.notice.id);
  assert.equal(trip.deadline, state.shift + 4);
  assert.equal(trip.confidence, trip.prior);
  state.assignments['north-ward'] = 0;
  const retained = retainClinicContact(state);
  assert.equal(retained.budget, state.budget - CONTACT_COST);
  assert.equal(retainClinicContact(retained), retained);
  const poor = { ...state, budget: 0 };
  assert.equal(retainClinicContact(poor), poor);
  const filed = assessment(until(retained, 12), trip.id);
  assert.equal(filed.evidence.filter(e => e.family === 'patient-dispatcher').length, 1);
  assert.match(filed.evidence.find(e => e.family === 'patient-dispatcher').detail, /replacement ride/);
  assert.equal(filed.evidence.find(e => e.source === 'Local press digest').family, lead.notice.id);
  assert.equal(filed.confidence, filed.prior - 36);
});
