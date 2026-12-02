import test from 'node:test';
import assert from 'node:assert/strict';
import { advanceShift, newGame, respond } from '../src/sim.js';
import { attentionItems, encounteredLessons, lessons, nextLesson } from '../src/reading.js';
import { noticeKey } from '../src/provenance.js';

test('attention excludes routine notices, unaffordable clerks and closed decisions', () => {
  let s = newGame(0);
  assert.deepEqual(attentionItems(s), []);
  s.reopenAt['north-ward'] = 6;
  s = advanceShift(s);
  const ferry = s.assessments.find(f => f.type === 'breakwater');
  assert.ok(attentionItems(s).some(i => i.action === 'file' && i.value === ferry.id));
  assert.ok(attentionItems(s).some(i => i.action === 'queue'));
  assert.ok(!attentionItems({ ...s, budget: 0 }).some(i => i.action === 'queue'));
  s = respond(s, ferry.id, 'dismiss');
  s = advanceShift(s);
  assert.ok(!attentionItems(s).some(i => i.value === ferry.id || i.action === 'queue'));
});

test('a shared register finding gets one actionable prompt and the Commission prompt can be read once', () => {
  const s = advanceShift(newGame(0));
  const parent = s.assessments.find(f => f.type === 'breakwater' && !f.review);
  const key = noticeKey(parent);
  s.origins = { [key]: { check: { missing: true } } };
  s.standing.docket.files = 22;
  assert.equal(attentionItems(s).filter(i => i.action === 'register').length, 1);
  assert.ok(attentionItems(s).some(i => i.action === 'terms'));
  s.reading = { reviewRead: s.standing.reviews };
  s.origins[key].challenged = true;
  assert.ok(!attentionItems(s).some(i => ['terms', 'register'].includes(i.action)));
});

test('introductions follow public events and defer unrelated topics during complex files', () => {
  const s = advanceShift(newGame(0));
  const review = s.assessments.find(f => f.review);
  assert.deepEqual(encounteredLessons(s), ['review']);
  assert.equal(nextLesson(s, { file: review }), 'review');
  s.origins = { [noticeKey(review)]: { hops: [{}, {}] } };
  s.reading = { encountered: ['plant', 'commission'], seen: ['review'] };
  assert.equal(nextLesson(s, { file: review }), 'chain');
  s.reading.seen.push('chain');
  assert.equal(nextLesson(s, { file: review }), undefined);
  assert.equal(nextLesson(s, { tab: 'archive' }), undefined);
  s.assessments = [];
  assert.equal(nextLesson(s, { tab: 'archive' }), 'plant');
  s.reading.dismissedAt = s.shift;
  assert.equal(nextLesson(s, { tab: 'archive' }), undefined);
  assert.equal(Object.keys(lessons).length, 9);
});

test('settled outcomes retain the filing and queued copies retain the final intake obstacle', () => {
  let s = newGame(0);
  s.reopenAt['north-ward'] = 6;
  const file = s.assessments.find(f => f.type === 'breakwater');
  s = respond(s, file.id, 'dismiss');
  while (s.shift < file.deadline) s = advanceShift(s);
  assert.match(s.history.find(e => e.caseId === file.id && e.type === 'outcome').cause, /Close without advisory.*Shift 1/);
  assert.match(s.history.find(e => e.title.endsWith('expired')).cause, /paperwork through Shift 5/);
});
