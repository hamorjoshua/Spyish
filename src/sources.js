import { startingStanding } from './standing.js';
// Case files use a stable interview slot for each person so a second conversation
// with them replaces their earlier evidence, even when other sources leave.
const NAMES = {
  breakwater: ['Mara Keel', 'Tom Arlen', 'Ida Shaw'],
  'north-ward': ['Ada Vale', 'Sam Fen', 'Kit Lowe'],
  halcyon: ['Leon Bell', 'Ruth Moss', 'Cleo Ward'],
  'crown-hill': ['Inez Park', 'Owen Gray', 'Jo Kent'],
  twinbridge: ['Nell Ross', 'Ari Beck', 'May Stone'],
  easthaven: ['June Pike', 'Emil West', 'Sal Reed'],
};
const FIRST = ['Fran', 'Theo', 'Edie', 'Nico', 'Beth', 'Robin', 'Lena', 'Ellis'];
const LAST = ['Dale', 'Ash', 'Carr', 'Wells', 'Cole', 'Firth', 'Glass', 'Page', 'Hill'];
export const RECRUIT_COST = 32;
export const INTRO_SHIFTS = 6;

function shuffle(seed) {
  let n = seed >>> 0;
  n = Math.imul(n ^ (n >>> 16), 0x85ebca6b);
  n = Math.imul(n ^ (n >>> 13), 0xc2b2ae35);
  return (n ^ (n >>> 16)) >>> 0;
}

function person(id, district, name, skill, compromised, ready) {
  return { id, district, name, skill, compromised, ready, totals: {}, cases: [] };
}

export function startDirectory(seed) {
  const people = {};
  const districts = Object.keys(NAMES);
  const rosterSeed = shuffle(seed);
  const ranked = Array.from({ length: 18 }, (_, i) => i)
    .sort((a, b) => shuffle(rosterSeed + 311 + a) - shuffle(rosterSeed + 311 + b));
  const compromisedCount = 1 + shuffle(rosterSeed + 939) % 3;
  const compromisedSlots = new Set(ranked.slice(0, compromisedCount));
  for (const [d, district] of districts.entries()) {
    NAMES[district].forEach((name, i) => {
      const slot = d * 3 + i;
      const id = district + '-' + i;
      const skill = shuffle(rosterSeed + 23 + slot) % 3 - 1;
      const compromised = compromisedSlots.has(slot);
      people[id] = person(id, district, name, skill, compromised, 1);
    });
  }
  return { seed, next: 0, people };
}

export function roster(state, district) {
  return Object.values(state.directory.people).filter(p => p.district === district && !p.retired);
}

export function cutSource(state, id) {
  const p = state.directory.people[id];
  if (!p || p.retired || p.ready > state.shift || roster(state, p.district).filter(s => s.ready <= state.shift).length <= 1) return state;
  const standing = state.standing ?? startingStanding();
  return { ...state,
    standing: { ...standing, docket: { ...standing.docket, cuts: standing.docket.cuts + 1 } },
    directory: { ...state.directory, people: { ...state.directory.people, [id]: { ...p, retired: state.shift } } },
  };
}

export function recruitSource(state, district) {
  if (!Object.hasOwn(NAMES, district) || roster(state, district).length >= 3 || state.budget < RECRUIT_COST) return state;
  const { seed, next, people } = state.directory;
  const roll = shuffle(seed + next + 431);
  const id = 'recruit-' + next;
  const name = FIRST[next % FIRST.length] + ' ' + LAST[Math.floor(next / FIRST.length) % LAST.length];
  const p = person(id, district, name, roll % 3 - 1, shuffle(roll) % 12 === 0, state.shift + INTRO_SHIFTS);
  return { ...state, budget: state.budget - RECRUIT_COST, directory: { seed, next: next + 1, people: { ...people, [id]: p } } };
}

export function interviewOrder(state, file) {
  const ready = roster(state, file.districtId).filter(p => p.ready <= state.shift);
  const start = (file.opened - 1) % ready.length;
  return ready.slice(start).concat(ready.slice(0, start)).map(p => p.id);
}

export function trainingRemaining(person) {
  if (!person.id.startsWith('recruit-')) return 0;
  const settled = Object.values(person.totals).reduce((sum, c) => sum + c.seen, 0);
  return Math.max(0, 4 - settled);
}

export function interviewSlots(state, file, shift) {
  const order = file.interviewOrder ?? interviewOrder(state, file);
  return order.map((id, index) => ({ person: state.directory.people[id], index }))
    .filter(({ person }) => !person.retired && person.ready <= shift &&
      (!trainingRemaining(person) || (shift - person.ready) % 2 === 0))
    .sort((a, b) => Number(b.person.id === file.nextSource) - Number(a.person.id === file.nextSource));
}

export function interviewCapacity(state, district) {
  const registerCheck = Object.values(state.origins ?? {}).some(o => o.from === district && o.request);
  return Math.max(0, state.assignments[district] - Number(registerCheck));
}

export function requestInterview(state, caseId, personId) {
  const file = state.assessments.find(f => f.id === caseId);
  if (!file || file.deadline <= state.shift + 1 || !interviewCapacity(state, file.districtId)) return state;
  if (!interviewSlots(state, file, state.shift + 1).some(slot => slot.person.id === personId)) return state;
  return { ...state, assessments: state.assessments.map(f => f === file ? { ...f, nextSource: personId } : f) };
}

export function interviewAccuracy(source, typical) {
  return typical + source.skill * Math.min(.13, .99 - typical);
}

// Store lifetime counts and the latest 40 settled files per person. A revised
// interview remains readable, but each verdict counts just the final position.
export function settleInterviews(state, file, planted, cause) {
  for (const [id, calls] of Object.entries(file.interviews ?? {})) {
    const p = state.directory.people[id];
    const type = file.review ?? file.type;
    const counts = p.totals[type] ?? { right: 0, seen: 0, plants: 0, endorsed: 0 };
    const supports = calls.at(-1).supports;
    const totals = { ...p.totals, [type]: {
      right: counts.right + Number(supports === file.truth), seen: counts.seen + 1,
      plants: counts.plants + Number(planted), endorsed: counts.endorsed + Number(planted && supports),
    } };
    const row = { title: file.title, opened: file.opened, closed: state.shift, calls, truth: file.truth, planted, cause };
    state.directory.people[id] = { ...p, totals, cases: [row, ...p.cases.slice(0, 39)] };
  }
}
