import { attentionItems, encounteredLessons, lessons, nextLesson } from './reading.js';
import { REVIEW_SIZE, cityRemit, mandates, startingStanding } from './standing.js';
import { BRANCHES, FORWARDS, RECALL_FORWARDS, dispatchDesks } from './routing.js';
import { trainingRemaining, interviewCapacity, interviewSlots, requestInterview, roster, cutSource, recruitSource, RECRUIT_COST, INTRO_SHIFTS } from './sources.js';
import { CONTACT_LOOKUP, investigate, noticeKey, provenanceOptions } from './provenance.js';
import '@fontsource-variable/manrope';
import '@fontsource-variable/space-grotesk';
import './style.css';
import { CITY_REFERRALS, isCityCase, CONTACTS, DISTRICT_TYPES, FORECASTS, REVIEWS } from './incidents.js';
import { icon } from './icons.js';
import {
  RELIEF_CLERK_COST, reliefClerkBlock, hireReliefClerk, CONTACT_COST, CONTACT_SHIFTS, routeLabel, coverageThrough, bookContact, ARCHIVE_BRIEF_LIMIT, AWAY_WORK_MS, DISTRICTS, HQ, LIVE_SPEEDS, SHIFT_MS, advanceShift,
  assignTeams, availableTeams, catchUp, migrateTimeSettings, newGame, recruitTeam,
  recruitmentCost, respond, responseOptions,
} from './sim.js';

const SAVE_KEY = 'spyish-meridian-v1';
const TABS = [
  ['network', 'Network', 'network'],
  ['assessments', 'Assessments', 'file-search'],
  ['attention', 'Attention', 'clock-3'],
  ['teams', 'Teams', 'users-round'],
  ['archive', 'Archive', 'archive'],
];
const TITLES = {
  network: ['Meridian network', 'Follow district reports and act on the assessments that matter.'],
  assessments: ['Assessments', 'Weigh the evidence, uncertainty, and cost of each response.'],
  attention: ['Needs attention', 'Decisions with a deadline or a new reason to act.'],
  teams: ['Field teams', 'Assign scarce teams where another report would change a decision.'],
  archive: ['Intelligence archive', 'Review reports, decisions, and their consequences as they become known.'],
};
const app = document.querySelector('#app');
const announcement = document.querySelector('#announcement');
const formatter = new Intl.NumberFormat('en-US');
const count = (value) => formatter.format(value);
const plural = (value, unit) => `${count(value)} ${unit}${value === 1 ? '' : 's'}`;
const escape = (value) => String(value).replace(/[&<>"']/g, (char) => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
}[char]));

function button(action, description, body, classes = '', attributes = '') {
  return `<button type="button" data-action="${action}" class="${classes}" ${description ? `aria-label="${escape(description)}" title="${escape(description)}"` : ''} ${attributes}>${body}</button>`;
}

function heading(id, title, glyph) {
  return `<div class="panel-heading"><span class="heading-icon">${icon(glyph)}</span><h2 id="${id}">${title}</h2></div>`;
}

let tab = 'assessments';
let mapView = 'map';
let watching = false;
let selectedDistrict = 'breakwater';
let selectedCase;
let selectedSource;
let returnReport;
let savedOnDevice = true;
let offscreen = document.hidden;
let previousFrame = Date.now();
let previousSave = previousFrame;

function save(now = Date.now()) {
  state.savedAt = now;
  previousSave = now;
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(state));
  } catch {
    savedOnDevice = false;
  }
}

function header() {
  const due = attentionItems(state).length;
  return `<header class="site-header">
    <div class="header-inner">
      ${button('tab', 'Spyish home', `<span class="wordmark-icon">${icon('radar')}</span><span class="wordmark-copy">Spyish</span>`, 'wordmark', 'data-value="network"')}
      <nav class="main-nav" aria-label="Game views">
        ${TABS.map(([id, title, glyph]) => button('tab', id === 'attention' && due ? title + ', ' + plural(due, 'decision') : title, `${icon(glyph)}<span>${title}${id === 'attention' && due ? ' · ' + due : ''}</span>`, `nav-button${tab === id ? ' active' : ''}`,
          `data-value="${id}" ${tab === id ? 'aria-current="page"' : ''}`)).join('')}
      </nav>
      <div class="clock">
        <div class="clock-label">${icon('clock-3')}<strong>Shift ${count(state.shift)}</strong></div>
        <div class="clock-controls" role="group" aria-label="Shift controls">
          ${button('pause', state.speed ? 'Pause shifts' : 'Resume shifts', icon(state.speed ? 'pause' : 'play'), 'clock-button')}
          <div class="clock-speeds" role="group" aria-label="Live shift speed">
            ${LIVE_SPEEDS.map((speed) => button('speed', `Run shifts at ${speed}×`, `${speed}×`, 'clock-button',
              `data-value="${speed}" aria-pressed="${state.speed === speed}"`)).join('')}
          </div>
          ${button('advance', 'Advance one shift', icon('skip-forward'), 'clock-button')}
        </div>
        <div class="clock-progress" aria-hidden="true"><div></div></div>
      </div>
    </div>
  </header>`;
}

function updateClock() {
  const fill = app.querySelector('.clock-progress > div');
  if (fill) fill.style.width = `${state.elapsed / SHIFT_MS * 100}%`;
}

function view(next) {
  if (tab !== next || watching) {
    tab = next;
    watching = false;
    window.scrollTo(0, 0);
  }
}

function step(now) {
  if (offscreen || document.hidden) return;
  state.elapsed += Math.max(0, now - previousFrame) * state.speed;
  previousFrame = now;
  if (state.elapsed >= SHIFT_MS) {
    while (state.elapsed >= SHIFT_MS) state = advanceShift({ ...state, elapsed: state.elapsed - SHIFT_MS });
    save(now);
    render();
    return;
  }
  if (now - previousSave >= 2000) save(now);
  updateClock();
}

function completeAwayWork(now) {
  const result = catchUp(state, now);
  state = result.state;
  returnReport = result.blocks ? result.briefs : undefined;
}

function resume(now) {
  if (!offscreen || document.hidden) return;
  offscreen = false;
  completeAwayWork(now);
  previousFrame = now;
  save(now);
  render();
}

function suspend(now) {
  if (offscreen) return;
  offscreen = true;
  state.elapsed = Math.min(SHIFT_MS - 1, state.elapsed + Math.max(0, now - previousFrame) * state.speed);
  save(now);
}

document.addEventListener('visibilitychange', () => {
  if (document.hidden) suspend(Date.now());
  else resume(Date.now());
});
window.addEventListener('pagehide', () => suspend(Date.now()));
window.addEventListener('pageshow', (event) => {
  if (event.persisted) resume(Date.now());
});

const EVENT_ICONS = {
  report: 'radio', assessment: 'file-search', evidence: 'file-search', response: 'flag',
  impact: 'activity', outcome: 'activity', shift: 'clock-3', advisory: 'bell', waiting: 'clock-3',
  coordination: 'users-round', team: 'users-round', resource: 'coins',
};

function archiveEntries(entries) {
  return `<div class="archive-entries">
    ${entries.map(({ type, title, detail, shift, caseId, cause }) => `<article class="archive-entry">
      <span class="archive-icon ${escape(type)}">${icon(EVENT_ICONS[type] ?? 'radio')}</span>
      <div class="archive-copy"><h3>${escape(title)}</h3>${['outcome', 'oversight'].includes(type) ? disclosure('reason-' + shift + '-' + (caseId ?? '') + title, 'Why this happened', `<p>${escape(detail)}</p>${cause ? `<p>${escape(cause)}</p>` : ''}`) : detail ? `<p>${escape(detail)}</p>` : ''}</div>
      <time>Shift ${count(shift)}</time>
    </article>`).join('')}
    ${entries.length ? '' : '<p class="empty-state">The archive fills as reports arrive and cases resolve.</p>'}
  </div>`;
}

function routeArchive() {
  const records = state.routeArchive ?? [];
  const guards = Object.entries(state.office?.guards ?? {}).filter(([, end]) => end >= state.shift);
  return `<section class="notice-trail"><h3>Settled notice routes</h3>
    ${guards.map(([route, end]) => `<p>Inspectors on the ${route} route through Shift ${count(end)}.</p>`).join('')}
    ${records.length ? `<ol>${records.map(r => `<li>Shift ${count(r.issued)} · ${escape(FORECASTS[r.type]?.title ?? districtById[r.district].name)} · ${r.relay ? 'relay' : 'direct'} ${(r.hops ?? []).map(h => ' → ' + escape(REVIEWS[h.review].title) + (h.held ? ' (held)' : '')).join('')} · ${r.planted ? 'planted' : 'authentic'}${r.exposed ? ' · exposed by bureau' : r.challenged ? ' · wrongful accusation' : ''} (settled ${count(r.shift)})${r.reason ? disclosure('route-' + r.issued + r.type, 'Why this verdict', `<p>${escape(r.reason)}</p>`) : ''}</li>`).join('')}</ol>` : '<p>No route verdicts filed yet.</p>'}
  </section>`;
}

function sourceRecord(person, type) {
  const counts = person.totals[type];
  return counts ? `Right on ${counts.right} of ${counts.seen} settled cases of this kind` : 'No settled cases of this kind';
}

function sourceArchive() {
  const people = Object.values(state.directory.people);
  const person = state.directory.people[selectedSource];
  const groups = DISTRICTS.map(d => `<optgroup label="${d.name}">${people.filter(p => p.district === d.id)
    .map(p => `<option value="${p.id}" ${p.id === selectedSource ? 'selected' : ''}>${escape(p.name)}${p.retired ? ' · cut' : ''}</option>`).join('')}</optgroup>`);
  const filter = `<label>Source record <select id="source-filter"><option value="">All archive entries</option>${groups.join('')}</select></label>`;
  if (!person) return filter;
  const active = roster(state, person.district);
  const ready = active.filter(p => p.ready <= state.shift);
  const types = Object.entries(person.totals);
  const planted = types.reduce((sum, [, c]) => sum + c.plants, 0);
  const endorsed = types.reduce((sum, [, c]) => sum + c.endorsed, 0);
  return `${filter}<h3>${escape(person.name)} · ${districtById[person.district].name}</h3>
    <p>${person.retired ? 'Cut on Shift ' + count(person.retired) : person.ready > state.shift ? 'Available on Shift ' + count(person.ready) : 'Available for interviews'}.</p>
    ${trainingRemaining(person) && !person.retired ? `<p>Learning district rounds · ${trainingRemaining(person)} more settled files until available every shift. Interview shifts start at ${person.ready} and repeat every two shifts.</p>` : ''}
    ${types.length ? `<ul>${types.map(([key, c]) => `<li>${escape((REVIEWS[key] ?? FORECASTS[key]).title)} · right on ${c.right} of ${c.seen}</li>`).join('')}</ul>
      <p>Supported the claim on ${endorsed} of ${planted} cases traced to planted notices. Counts use the last interview on each settled file.</p>` : '<p>No settled interviews yet.</p>'}
    ${!person.retired && ready.includes(person) && ready.length > 1 ? button('cut-source', '', 'Cut ' + escape(person.name), 'text-button', `data-value="${person.id}"`) : ''}
    ${active.length < 3 ? button('recruit-source', '', `Recruit in ${districtById[person.district].name} · ${RECRUIT_COST} budget`, 'primary-button', `data-value="${person.district}" ${state.budget < RECRUIT_COST ? 'disabled' : ''}`) : ''}
    <p>Cutting ends future interviews immediately. Recruits report on alternate shifts until they have interviewed on four settled files. A replacement needs ${RECRUIT_COST} budget and ${INTRO_SHIFTS} live shifts to join new files. Each district keeps one available source.</p>
    ${person.cases.length ? `<h3>Recent settled interviews</h3><ol>${person.cases.map(c => `<li><strong>${escape(c.title)}</strong> · opened Shift ${c.opened}. ${c.calls.map(call => `Shift ${call.shift}: ${call.supports ? 'supported' : 'disputed'}`).join(', ')}. Shift ${c.closed}: ${c.truth ? 'event confirmed' : 'event cleared'}, ${c.planted ? 'planted' : 'genuine'} notice.${c.cause ? disclosure('source-verdict-' + person.id + c.opened + c.title, 'Why this outcome', `<p>${escape(c.cause)}</p>`) : ''}</li>`).join('')}</ol>` : ''}`;
}

function standingPanel(full) {
  const standing = state.standing ?? startingStanding();
  const notices = state.routeArchive ?? [];
  const witness = standing.witnessReport;
  const plants = notices.filter(n => n.planted);
  return `<section class="notice-trail" aria-label="Bureau standing"><h3>Bureau standing</h3>
    <p>Trust ${count(state.trust)} · ${cityRemit(state) ? 'Eligible for citywide referrals' : 'District remit'} · ${escape(standing.terms)} filing rules.</p>
    <p>${mandates[standing.terms]} Next Civic Commission review in ${plural(REVIEW_SIZE - standing.docket.files, 'settled file')}.</p>
    <p>${notices.length ? `Circular Office activity in the last ${plural(notices.length, 'settled notice')}: ${plants.length} planted, ${plants.filter(n => n.exposed).length} exposed by the bureau.` : 'Circular Office activity awaits the first settled notices.'}</p>
    ${witness ? `<p>Shift ${count(witness.shift)} · ${districtById[witness.district].name}. ${witness.disrupted ? 'An exposed courier route broke contact with local witnesses.' : 'Couriers approached local interviewees. Compare their accounts before publishing.'}</p>${witness.reason ? disclosure('witness-report-' + witness.shift, 'Why this warning changed', `<p>${escape(witness.reason)}</p>`) : ''}` : ''}
    ${full ? `<p>Current docket · ${standing.docket.helped} confirmed interventions, ${standing.docket.missed} missed disruptions, ${standing.docket.falseAlerts} false public alerts, ${standing.docket.exposed} exposures, ${standing.docket.wrongful} wrongful accusations, ${standing.docket.cuts} sources cut.</p>` : ''}
    ${full && standing.findings.length ? `<details><summary>Commission findings</summary><ol>${standing.findings.map(f => `<li>Shift ${f.shift} · ${escape(f.detail)}</li>`).join('')}</ol></details>` : ''}
    </section>`;
}

function archivePanel(full = false) {
  const entries = state.history ?? [];
  return `<section class="panel archive-panel" aria-labelledby="archive-title">
    <div class="panel-header">
      ${heading('archive-title', full ? 'Intelligence archive' : 'Latest reports', 'archive')}
      ${full ? '' : button('tab', '', `Open archive ${icon('arrow-right')}`, 'text-button', 'data-value="archive"')}
    </div>
    ${disclosure('bureau-standing', 'Bureau standing & Commission findings', standingPanel(full))}
    ${full ? `<section class="notice-trail source-record">${sourceArchive()}</section>` : ''}
    ${full && !selectedSource ? disclosure('archive-routes', 'Settled notice routes', routeArchive()) : ''}
    ${full && !selectedSource && state.reading?.seen?.length ? disclosure('guide', 'Reading guide', state.reading.seen.filter(key => lessons[key]).map(key => `<h3>${lessons[key][0]}</h3><p>${lessons[key][1]}</p>`).join('')) : ''}
    ${full && selectedSource ? '' : archiveEntries(full ? entries : entries.slice(0, 3))}
  </section>`;
}

function returnNotice() {
  if (returnReport === undefined) return '';
  return `<section class="return-report" aria-label="While you were away">
    <span class="heading-icon">${icon('archive')}</span>
    <div><h2>While you were away</h2>
      <p>${returnReport ? `Prepared ${plural(returnReport, 'archive brief')}.` : 'No new archive briefs. Storage is full.'}
        Live shifts waited for you.</p>
    </div>
    ${button('dismiss-return', 'Dismiss return report', icon('x'), 'text-button')}
  </section>`;
}

function awayWork() {
  const minutes = Math.ceil((AWAY_WORK_MS - state.awayElapsed) / 60_000);
  return `<section class="away-work" aria-label="Away work settings">
    <div class="away-copy"><strong>Away work</strong><p>One brief per 5 minutes away. Briefs strengthen live field reports.</p></div>
    <div class="away-status">
      <span>${count(state.archiveBriefs)} / ${ARCHIVE_BRIEF_LIMIT} briefs</span>
      ${state.awayEnabled && state.archiveBriefs < ARCHIVE_BRIEF_LIMIT ? `<small>${count(minutes)} min to next</small>` : ''}
    </div>
    ${button('away-work', 'Away work', state.awayEnabled ? 'On' : 'Off', 'text-button away-toggle', `aria-pressed="${state.awayEnabled}"`)}
  </section>`;
}

function uncertainty(value) {
  if (value >= 75) return ['Claim likely', 'steady'];
  if (value >= 60) return ['Evidence leans in favor', 'warn'];
  if (value <= 25) return ['Claim unlikely', 'neutral'];
  if (value <= 40) return ['Evidence leans against', 'neutral'];
  return ['Claim uncertain', 'warn'];
}

function signalStyle(from, to) {
  return `--sx:${from.x};--sy:${from.y};--dx:${to.x - from.x};--dy:${to.y - from.y};--ex:${to.x};--ey:${to.y}`;
}

function metrics() {
  const free = availableTeams(state);
  const values = [
    ['Public trust', 'shield', 'cyan', count(state.trust), 'Out of 100'],
    ['Operations budget', 'coins', 'teal', count(state.budget), 'For responses and hiring'],
    ['Field teams', 'users-round', 'blue', count(state.teams), `${plural(free, 'team')} available`],
    ['Open assessments', 'file-search', 'amber', count(openCases().length), `${plural(state.report?.reports?.length ?? 0, 'report')} this shift`],
  ];
  return `<section class="resources" aria-label="Network metrics">
    ${values.map(([title, glyph, tint, value, detail]) => `<article class="resource">
      <span class="resource-icon tint-${tint}">${icon(glyph)}</span>
      <div class="resource-copy"><h2 class="resource-label">${title}</h2><strong class="resource-value">${value}</strong><div class="resource-detail">${detail}</div></div>
    </article>`).join('')}
  </section>`;
}

function remainingTime(assessment) {
  const remaining = Math.max(0, assessment.deadline - state.shift);
  return remaining === 0 ? 'Due this shift' : `${plural(remaining, 'shift')} left`;
}

function confidenceLabel(value) {
  if (value === 0) return '&lt;1';
  if (value === 100) return '&gt;99';
  return count(value);
}

function confidenceCard(assessment) {
  const [label, tint] = Object.values(assessment.sourceRatios).some(ratio => ratio !== 1)
    ? uncertainty(assessment.confidence) : ['Starting estimate', 'neutral'];
  return `<section class="confidence-card" aria-label="Chance if the notice is genuine">
    <div class="confidence-heading"><div><h3>Chance if the notice is genuine</h3><p>${label}</p></div>
      <strong class="confidence-value">${confidenceLabel(assessment.confidence)}<small>%</small></strong></div>
    <div class="confidence-meter ${tint}" role="meter" aria-label="Chance if the notice is genuine" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${assessment.confidence}">
      <div style="width:${assessment.confidence}%"></div>
    </div>

  </section>`;
}

function disclosure(key, label, body) {
  return `<details class="file-fold" data-fold="${escape(key)}"><summary>${escape(label)}</summary>${body}</details>`;
}

function caseEvidence(file) {
  const latest = [...new Map(file.evidence.map(e => [e.family, e])).values()].sort((a,b) => b.shift - a.shift);
  const weighted = latest.filter(e => e.ratio !== 1);
  const context = file.evidence.filter(e => e.ratio === 1);
  const superseded = file.evidence.filter(e => e.ratio !== 1 && !latest.includes(e));
  const rows = (items, historical = false) => items.map(e => {
    const repeated = file.evidence.some(old => old.family === e.family && old.shift < e.shift);
    const weight = historical ? 'Superseded · adds no further evidence' : e.ratio === 1 ? 'Adds no evidence' : e.ratio > 1 ? 'Supports the event' : 'Disputes the event';
    const odds = Math.max(e.ratio, 1 / e.ratio);
    return `<li><strong>${e.personId ? button('source', 'Read record for ' + e.source, escape(e.source), 'text-button', `data-value="${escape(e.personId)}"`) : escape(e.source)}</strong> · Shift ${e.shift}<p>${escape(e.detail)}</p>
      <small>${weight}${e.ratio !== 1 ? ' · ' + Math.round(100 * odds / (1 + odds)) + '% ' + (e.personId ? 'typical interview accuracy' : 'source accuracy') : ''}${!historical && repeated && e.ratio !== 1 ? ' · replaces the earlier report from this source' : ''}</small></li>`;
  }).join('');
  return `<section class="evidence-block"><h3>Independent evidence</h3>
    ${weighted.length ? `<ul class="report-list">${rows(weighted)}</ul>` : '<p>No independent report yet. The estimate starts from the service record.</p>'}
    ${superseded.length ? disclosure('earlier-' + file.id, 'Earlier reports · superseded', `<ul class="report-list">${rows(superseded, true)}</ul>`) : ''}
    ${context.length ? disclosure('background-' + file.id, 'Copies & background · add no evidence', `<ul class="report-list">${rows(context)}</ul>`) : ''}</section>`;
}

function linkedEvidence(assessment) {
  if (!assessment.notice) return '';
  const n = assessment.notice;
  const origin = state.origins?.[noticeKey(assessment)];
  const hops = origin?.hops ?? [n];
  const files = [...state.assessments, ...state.pending.map(p => p.assessment)]
    .filter(a => noticeKey(a) === noticeKey(assessment));
  const row = (id, title, status) => {
    const file = files.find(a => a.id === id);
    const label = file && file.id !== assessment.id
      ? button('case', '', escape(title), 'text-button', `data-value="${escape(id)}"`) : escape(title);
    return `<li>${label} · ${file ? (state.assessments.includes(file) ? 'open' : 'response filed') : status}</li>`;
  };
  const witnesses = new Map();
  for (const file of files) {
    for (const id of Object.keys(file.interviews ?? {})) {
      const titles = witnesses.get(id) ?? [];
      titles.push(file.title);
      witnesses.set(id, titles);
    }
  }
  return `<section class="linked-file"><strong>Notice chain · decisions close Shift ${n.deadline}</strong>
    <ol>${row(origin?.caseId ?? n.caseId, FORECASTS[n.type].title, 'origin')}
    ${hops.map(h => row('review-' + h.id, REVIEWS[h.review].title, h.held ? 'held for register verdict' : h.deadline < state.shift + 2 ? 'intake closed' : 'waiting for a desk')).join('')}</ol>
    ${hops.filter(h => h.desks).map(h => `<p>Shift ${h.shift} desk report<br>${deskLabels(h.desks)}<br> Sent to ${districtById[REVIEWS[h.review].district].name}.</p>`).join('')}
    <p>Starting chances on genuine notices: ${[FORECASTS[n.type].rate, ...hops.map(h => (h.parentRate ?? FORECASTS[n.type].rate) * REVIEWS[h.review].chance)].map(p => Math.round(p * 100) + '%').join(' → ')}. Each review requires the preceding event to have happened. Copies add no evidence.</p>
    ${[...witnesses].filter(([, titles]) => titles.length > 1).map(([id, titles]) =>
      `<p>${escape(state.directory.people[id].name)} reported on both ${escape(titles.join(' and '))}.</p>`).join('')}
    </section>`;
}

function provenancePanel(file) {
  const origin = state.origins?.[noticeKey(file)];
  if (!origin) {
    // Previously issued and introductory files retain their original evidence model.
    const first = file.notice?.from ?? file.districtId;
    const day = file.notice?.shift ?? file.opened;
    const parts = [`${districtById[first].name} · first seen · Shift ${count(day)}`];
    if (file.notice) parts.push(`${districtById[REVIEWS[file.notice.review].district].name} · copy received · Shift ${count(day)}`);
    const files = [...state.assessments, ...state.pending.map(p => p.assessment)].filter(a => noticeKey(a) === noticeKey(file));
    for (const a of files) {
      for (const e of a.evidence.filter(e => e.source === 'Local press digest')) {
        parts.push(`${districtById[a.districtId].name} · quoted in press digest · Shift ${count(e.shift)}`);
      }
    }
    return `<section class="notice-trail"><h3>Notice trail</h3><ol>${parts.map(part => `<li>${part}</li>`).join('')}</ol></section>`;
  }
  const options = provenanceOptions(state, file);
  const desk = districtById[origin.from].name;
  const control = (action, label, enabled) => button('provenance', '', label, 'text-button',
    `data-value="${escape(file.id)}" data-option="${action}" ${enabled ? '' : 'disabled'}`);
  const trail = origin.trail.map(step => `<li>${districtById[step.district].name} · ${escape(step.action)} · Shift ${count(step.shift)}</li>`).join('');
  return `<section class="notice-trail"><h3>Notice trail</h3><ol>${trail}</ol>
    ${button('routes', 'Read settled notice routes', 'Read settled routes', 'text-button')}
    ${origin.check ? `<p><strong>${origin.check.missing ? 'No matching register entry' : 'Register entry matches'}</strong> · ${escape(origin.check.reader)}, Shift ${origin.check.shift}. Late entries and copying errors make one check in ten misleading.</p>` : ''}
    ${origin.challenged ? `<p>Forgery challenge filed. Further copies are held. Verdict on Shift ${origin.deadline}.</p>`
      : origin.check?.missing && options.challenge ? `<p>Filing holds unopened copies until the verdict. Exposing a plant earns 6 trust and puts inspectors on this route for 12 shifts. Accusing an honest desk costs 8.</p>${control('challenge', 'File forgery challenge', true)}`
      : origin.request ? `<p>Register check requested. Keep a team in ${desk} through next shift.</p>`
      : !origin.check && state.assessments.some(a => a.id === file.id) ? `<p>A team in ${desk} can spend its next interview checking the issuing register. A booked contact can check the same register immediately.</p>
      ${control('team', 'Check register next shift', options.team)}
      ${origin.contact ? control('contact', `Contact lookup · ${CONTACT_LOOKUP} budget`, options.contact) : ''}` : ''}
  </section>`;
}

function assessmentPanel(assessment) {
  const options = assessment ? responseOptions(state, assessment.id) : [];
  const district = assessment ? districtById[assessment.districtId] : undefined;
  return `<section class="panel assessment-panel" aria-labelledby="assessment-panel-title">
    <div class="panel-header">
      ${heading('assessment-panel-title', options.length || !assessment ? 'Active assessment' : 'Response filed', 'file-search')}
      ${assessment ? `<span class="chip ${assessment.deadline - state.shift <= 1 ? 'urgent' : 'warn'}">${icon('clock-3')} ${remainingTime(assessment)}</span>`
        : '<span class="chip steady">No active cases</span>'}
    </div>
    ${assessment ? `<div class="assessment-body">
      <div class="assessment-meta">${icon('map-pin')} ${district.name}</div>
      <h3 class="assessment-title">${escape(assessment.title)}</h3>
      <p class="assessment-summary">${escape((assessment.review ? REVIEWS[assessment.review] : FORECASTS[assessment.type]).claim)}</p>
      ${confidenceCard(assessment)}
      ${caseEvidence(assessment)}
      <div data-lesson></div>
      ${disclosure('origin-' + assessment.id, provenanceOptions(state, assessment).challenge ? 'Notice origin, register & chain · missing entry' : 'Notice origin, register & chain', provenancePanel(assessment) + linkedEvidence(assessment))}
      ${disclosure('witness-' + assessment.id, 'Witness records & interviews', witnessDetails(assessment, district, options.length))}
      ${disclosure('terms-' + assessment.id, 'Commission terms', standingPanel(true))}
      ${options.length ? `
      <section class="response-block"><div class="subheading"><h3>Response</h3><span>${count(state.budget)} budget available</span></div>
        <p class="response-note">${escape(assessment.summary.slice((assessment.review ? REVIEWS[assessment.review] : FORECASTS[assessment.type]).claim.length).trim())}</p>
        <p class="response-note">Leave the assessment open to gather evidence until Shift ${assessment.deadline}. If reports make a strong case, local desks can arrange a limited backup.</p>
        <div class="response-list">${options.map((option, index) => {
          const disabled = option.disabled || option.cost > state.budget;
          const glyph = { narrow: 'users-round', broad: 'bell', dismiss: 'x' }[option.id] ?? 'flag';
          const hint = `response-hint-${escape(option.id)}`;
          const cost = `response-cost-${escape(option.id)}`;
          return button('respond', option.label, `<span class="response-icon">${icon(glyph)}</span><span class="response-copy"><strong>${escape(option.label)}</strong><small id="${hint}">${escape(option.detail)}</small></span>
            <span class="response-cost" id="${cost}">${option.cost ? `${icon('coins')} ${count(option.cost)}` : 'No cost'}</span>`,
            `response-button${index === 0 ? ' primary' : ''}`, `data-value="${escape(assessment.id)}" data-option="${escape(option.id)}" aria-describedby="${hint} ${cost}" ${disabled ? 'disabled' : ''}`);
        }).join('')}</div>
      </section>` : `<p>Response filed. Outcome due Shift ${assessment.deadline}.</p>`}
    </div>` : `<div class="assessment-empty"><span class="heading-icon">${icon('check')}</span><h3>No decisions pending</h3><p>District reports will appear as the network runs.</p>
      ${button('advance', '', `Advance one shift ${icon('arrow-right')}`, 'text-button')}</div>`}
  </section>`;
}

function witnessDetails(file, district, open) {
  const people = Object.keys(file.interviews ?? {}).map(id => state.directory.people[id]).filter(Boolean);
  const records = people.map(p => button('source', '', escape(p.name) + ' · ' + sourceRecord(p, file.review ?? file.type), 'text-button', `data-value="${escape(p.id)}"`)).join('');
  const def = file.review ? REVIEWS[file.review] : FORECASTS[file.type];
  return `<p>${escape(def.method)}</p>${records}${open && file.deadline > state.shift + 1 ? verificationRow(district) + interviewPicker(file) : '<p>Interviews have closed for this decision.</p>'}`;
}

function interviewPicker(file) {
  const slots = interviewSlots(state, file, state.shift + 1);
  const capacity = interviewCapacity(state, file.districtId);
  if (!capacity) return '';
  return `<section class="notice-trail"><h3>Next shift’s interviews</h3>
    <p>${capacity < slots.length ? 'Choose whom the first team asks. Each additional team interviews a different source.' : 'Assigned teams can reach every available source.'}</p>
    ${slots.map(({ person }, i) => `<div><strong>${escape(person.name)}</strong> · ${sourceRecord(person, file.review ?? file.type)}
      ${button('source', 'Read record for ' + person.name, 'Record', 'text-button', `data-value="${person.id}"`)}
      ${i < capacity ? '<small>Scheduled</small>' : ''}
      ${capacity < slots.length && i !== 0 ? button('ask-source', '', 'Ask first', 'text-button', `data-value="${file.id}" data-option="${person.id}"`) : ''}</div>`).join('')}
    ${slots.length ? '' : '<p>No source on this file is available next shift.</p>'}</section>`;
}

function verificationRow(district) {
  const posted = state.assignments[district.id] ?? 0;
  const free = availableTeams(state);
  const canAssign = free > 0;
  return `<div class="verification-row">
    <span class="heading-icon">${icon('users-round')}</span>
    <div class="verification-copy"><strong>${plural(posted, 'team')} in ${district.name}</strong>
      <small>${posted ? 'Assigned teams check the report next shift.' : canAssign ? 'Assign a team to get an independent check next shift.' : 'Free a team in another district to check this report next shift.'}</small></div>
    ${canAssign ? button('team', `Assign one team to ${district.name}`, `${icon('plus')} Assign team`, 'text-button verification-action',
      `data-value="${district.id}" data-delta="1"`)
      : button('tab', 'Review team assignments', `Teams ${icon('arrow-right')}`, 'text-button verification-action', 'data-value="teams"')}
  </div>`;
}

const districtById = Object.fromEntries(DISTRICTS.map((district) => [district.id, district]));

function openCases() {
  return [...state.assessments].sort((a, b) => a.deadline - b.deadline || b.confidence - a.confidence);
}

function activeCase() {
  const cases = openCases();
  return cases.find(({ id }) => id === selectedCase) ?? state.pending.find(p => p.assessment.id === selectedCase)?.assessment
    ?? cases.find(({ districtId }) => districtId === selectedDistrict)
    ?? cases[0];
}

function caseSelector(districtId) {
  selectedDistrict = districtId;
  selectedCase = openCases().find((item) => item.districtId === districtId)?.id;
}

function deskLabels(desks) {
  return desks.map(d => `${REVIEWS[d.review].title} · ${plural(d.teams, 'team')} · ${d.busy ? 'desk busy until Shift ' + count(d.freeAt) : 'desk free at intake'}${d.onDuty ? ' · on duty' : ''}`).join('<br>');
}

function dispatchPreview(district) {
  const next = { ...state, shift: state.shift + 1 };
  const city = cityRemit(state);
  const entries = [
    ...Object.entries(BRANCHES).filter(([key]) => DISTRICT_TYPES[district].includes(key) || (city && key === CITY_REFERRALS[district])),
    ...Object.entries(city ? { ...FORWARDS, ...RECALL_FORWARDS } : FORWARDS).filter(([key]) => REVIEWS[key].district === district),
  ];
  return `<details class="notice-trail"><summary>Dispatch outlook · Shift ${next.shift}</summary>
    <p>Dispatch favors staffed desks with room for a case. When conditions are similar, the duty desk has a slight edge. Some reviews forward a second copy if time remains.</p>
    ${entries.map(([key, pair]) => `<p><strong>${(FORECASTS[key] ?? REVIEWS[key]).title}${RECALL_FORWARDS[key] ? ' · provisions recall' : ''}</strong><br>${deskLabels(dispatchDesks(next, pair))}</p>`).join('')}</details>`;
}

function boardPanel() {
  const reports = state.report?.reports ?? [];
  const cases = openCases();
  const showMap = watching || mapView === 'map';
  const district = districtById[selectedDistrict];
  const activeReports = reports.filter((report) => report.districtId === district.id);
  const pending = cases.filter((item) => item.districtId === district.id);
  const notices = [...cases, ...state.pending.map(p => p.assessment)].flatMap(a =>
    state.origins?.[noticeKey(a)]?.hops ?? (a.notice ? [a.notice] : []));
  const routes = [...new Map(notices.filter(n => !n.held).map(n => [n.id, n])).values()];
  const chains = Map.groupBy(routes, n => n.rootId ?? n.id);
  const waiting = state.pending.find(({ assessment }) => assessment.districtId === district.id);
  return `<section class="panel board-panel" aria-labelledby="board-title">
    <div class="panel-header">
      ${heading('board-title', 'District network', 'network')}
      <div class="panel-tools">
        ${watching ? button('speed', 'Watch at 4×', `${icon('play')} 4×`, 'text-button watch-pace', `data-value="4" aria-pressed="${state.speed === 4}"`)
          : `<div class="view-switch" aria-label="Network display">
            ${button('view', 'Map view', 'Map', showMap ? 'chosen' : '', `data-value="map" aria-pressed="${showMap}"`)}
            ${button('view', 'District ledger view', 'Ledger', showMap ? '' : 'chosen', `data-value="ledger" aria-pressed="${!showMap}"`)}
          </div>`}
      </div>
    </div>
    ${showMap ? `<div class="city-map ${state.speed ? '' : 'clock-paused'}" role="group" aria-label="Meridian district map">
      <div class="map-environment" aria-hidden="true">
        ${DISTRICTS.map((node) => `<span class="map-signal${node.id === district.id ? ' selected' : ''}${reports.some((report) => report.districtId === node.id) ? ' active' : ''}" style="${signalStyle(node, HQ)}"></span>`).join('')}
        ${routes.map(n => `<span class="map-signal warn" style="${signalStyle(districtById[n.from], districtById[REVIEWS[n.review].district])}"></span>`).join('')}
        ${reports.map((report, index) => `<span class="signal-packet${report.evidenceId?.includes('-field-') ? ' corroborated' : ''}" style="${signalStyle(districtById[report.districtId], HQ)};--stagger:${index % 7}">${icon('radio')}</span>`).join('')}
      </div>
      <span class="map-tag">${icon('radio')} ${plural(reports.length, 'report')} received</span>
      <span class="map-day"><i></i>${state.speed ? 'Network live' : 'Paused'}</span>
      <div class="map-pin kind-hq" style="--x:${HQ.x}%;--y:${HQ.y}%" aria-label="Bureau headquarters">
        <span class="pin-symbol">${icon('radar')}</span><span class="pin-label">HQ</span>
      </div>
      ${DISTRICTS.map((node) => {
        const alert = cases.some(({ districtId }) => districtId === node.id);
        return button('district', `${node.name}${alert ? ', active assessment' : ''}`,
          `<span class="pin-symbol">${icon(node.icon)}${alert ? '<i class="pin-alert" aria-hidden="true"></i>' : ''}</span><span class="pin-label">${node.name}</span>`,
          `map-pin kind-district${node.id === district.id ? ' selected' : ''}${alert ? ' flagged' : ''}`,
          `data-value="${node.id}" style="--x:${node.x}%;--y:${node.y}%" aria-pressed="${node.id === district.id}"`);
      }).join('')}
    </div>
    <div class="map-legend"><span><i class="legend-signal"></i> Report received</span><span><i class="legend-selected"></i> Selected district</span><span><i class="legend-assessment"></i> Open assessment</span></div>`
    : `<div class="district-ledger">${DISTRICTS.map((node) =>
      button('district', node.name, `<span class="heading-icon">${icon(node.icon)}</span><strong>${node.name}</strong><span>${plural(state.assignments[node.id] ?? 0, 'team')}</span><span>${plural(reports.filter(({ districtId }) => districtId === node.id).length, 'report')}</span>`,
        `district-row${node.id === district.id ? ' selected' : ''}`, `data-value="${node.id}" aria-pressed="${node.id === district.id}"`)).join('')}</div>`}
    ${routes.length ? `<div class="map-legend" aria-label="Linked notices">${[...chains].map(([id, hops]) => {
      const path = [districtById[hops[0].from].name, ...hops.map(h => districtById[REVIEWS[h.review].district].name)];
      return button('trace', '', escape(path.join(' → ')), 'text-button', `data-value="${escape(id)}"`);
    }).join('')}</div>` : ''}
    ${dispatchPreview(district.id)}
    <div class="district-footer">
      <div class="district-name"><span class="heading-icon">${icon(district.icon)}</span><div><strong>${district.name}</strong><small>${pending.length ? plural(pending.length, 'open assessment') : waiting ? `Outcome due Shift ${count(waiting.assessment.deadline)}` : 'No open assessments'}</small></div></div>
      <div class="district-meta"><span>${icon('users-round')} ${plural(state.assignments[district.id] ?? 0, 'team')}</span><span>${icon('radio')} ${plural(activeReports.length, 'report')}</span></div>
    </div>
  </section>`;
}

function watchPanel() {
  const reports = state.report?.reports ?? [];
  const caseCount = openCases().length;
  return `<section class="panel watch-panel" aria-labelledby="watch-title">
    <div class="panel-header">${heading('watch-title', 'Incoming reports', 'radio')}
      <span class="chip ${caseCount ? 'warn' : 'steady'}">${plural(caseCount, 'open assessment')}</span>
    </div>
    <div class="watch-body">
      ${reports.length ? `<ol class="watch-reports">${reports.map((report) => `<li>
        <span class="heading-icon">${icon(districtById[report.districtId].icon)}</span>
        <div><small>${districtById[report.districtId].name}</small><strong>${escape(report.title)}</strong><p>${escape(report.detail)}</p></div>
      </li>`).join('')}</ol>` : '<p class="empty-state">No district reports arrived this shift.</p>'}
    </div>
  </section>`;
}

function dossiers() {
  const current = activeCase();
  const cases = openCases();
  return `<div class="dossier-grid">
    <section class="panel dossier-panel" aria-labelledby="docket-title">
      <div class="panel-header desktop-docket">${heading('docket-title', 'Assessment queue', 'clipboard-list')}</div>
      <label class="phone-docket">Case file
        <select id="file-picker" aria-label="Choose a case file">
          ${[...cases, ...state.pending.map(p => p.assessment)].map(f => `<option value="${escape(f.id)}" ${current?.id === f.id ? 'selected' : ''}>${escape(f.title)} · ${cases.includes(f) ? remainingTime(f) : 'filed'} · ${confidenceLabel(f.confidence)}% if genuine</option>`).join('')}
        </select>
      </label>
      <div class="dossier-list">${cases.length ? cases.map((assessment) => {
        const district = districtById[assessment.districtId];
        const selected = current?.id === assessment.id;
        return button('case', `Review ${assessment.title}`,
          `<span class="heading-icon">${icon(district.icon)}</span><span class="dossier-copy"><strong>${escape(assessment.title)}</strong><small>${district.name} · ${remainingTime(assessment)}</small></span><span class="case-confidence">${confidenceLabel(assessment.confidence)}% if genuine</span>${icon('chevron-right')}`,
          `dossier-row${selected ? ' selected' : ''}`, `data-value="${escape(assessment.id)}" aria-pressed="${selected}"`);
      }).join('') : '<p class="empty-state">No assessments are awaiting a response.</p>'}</div>
      ${state.pending.length ? `<section class="dossier-list pending-outcomes" aria-label="Pending outcomes"><h3>Pending outcomes</h3>
        ${state.pending.map(({ assessment }) => `<button type="button" data-action="case" data-value="${escape(assessment.id)}" class="dossier-row"><span class="heading-icon">${icon('clock-3')}</span>
          <div class="dossier-copy"><strong>${escape(assessment.title)}</strong><small>Outcome due Shift ${count(assessment.deadline)}</small></div></button>`).join('')}
      </section>` : ''}
    </section>
    ${assessmentPanel(current)}
  </div>`;
}

function teamControls(id, name) {
  const assigned = state.assignments[id] ?? 0;
  return `<div class="stepper" role="group" aria-label="Field teams in ${name}">
    ${button('team', `Remove one team from ${name}`, icon('minus'), '', `data-value="${id}" data-delta="-1" ${assigned === 0 ? 'disabled' : ''}`)}
    <strong>${assigned}</strong>
    ${button('team', `Assign one team to ${name}`, icon('plus'), '', `data-value="${id}" data-delta="1" ${availableTeams(state) === 0 ? 'disabled' : ''}`)}
  </div>`;
}

function teamsView() {
  const free = availableTeams(state);
  const reports = state.report?.reports ?? [];
  const cost = recruitmentCost(state);
  return `<div class="teams-grid">
    <section class="panel teams-panel" aria-labelledby="team-overview-title">
      <div class="panel-header">${heading('team-overview-title', 'Team capacity', 'users-round')}</div>
      <div class="teams-body">
        <p>Available budget · ${count(state.budget)}</p><dl class="teams-stats"><div><dt>Total teams</dt><dd>${count(state.teams)}</dd></div><div><dt>Assigned</dt><dd>${count(state.teams - free)}</dd></div><div><dt>Available</dt><dd>${count(free)}</dd></div></dl>
        <p>Districts report on their own. Assigned teams can corroborate those reports and change confidence before a deadline.</p>
        ${Object.entries(CONTACTS).map(([id, c]) => `<h3>${c.name}</h3><p>Covers new notices for ${c.scope} over the next ${CONTACT_SHIFTS} live shifts. ${plural(state.assignments[c.district], 'field team')} currently assigned in ${districtById[c.district].name}. The contact files an independent check even when the district has no team.</p>
          ${coverageThrough(state, id) > state.shift ? `<p>On duty through Shift ${count(coverageThrough(state, id))}</p>` : button('contact', '', `Book ${CONTACT_SHIFTS} shifts · ${CONTACT_COST} budget`, 'primary-button', `data-value="${id}" ${state.budget < CONTACT_COST ? 'disabled' : ''}`)}`).join('')}
        ${cost === null ? '<p>All seven team positions are filled.</p>' : `<div class="recruit-team">
          ${button('recruit', '', `${icon('plus')} Recruit a team for ${count(cost)}`, 'primary-button', cost > state.budget ? 'disabled' : '')}
          ${cost > state.budget ? `<small>${count(cost - state.budget)} more budget needed</small>` : '<small>Your new team starts unassigned.</small>'}
        </div>`}
      </div>
    </section>
    <section class="panel teams-panel" aria-labelledby="team-assign-title">
      <div class="panel-header">${heading('team-assign-title', 'District assignments', 'map-pin')}</div>
      <div class="team-list">${DISTRICTS.map(({ id, name, icon: glyph }) => `<div class="team-row">
        ${button('network-district', '', `<span class="heading-icon">${icon(glyph)}</span><span><strong>${name}</strong><small>${plural(reports.filter(({ districtId }) => id === districtId).length, 'report')} this shift</small></span>`, 'team-name', `data-value="${id}"`)}
        ${teamControls(id, name)}
      </div>`).join('')}</div>
    </section>
  </div>`;
}

function page() {
  if (tab === 'assessments') return dossiers();
  if (tab === 'teams') return teamsView();
  if (tab === 'archive') return archivePanel(true);
  if (tab === 'attention') return attentionPanel();
  return `<div class="network-grid${watching ? ' watch-grid' : ''}">
    ${boardPanel()}
    ${watching ? watchPanel() : assessmentPanel(activeCase())}
  </div>${archivePanel()}`;
}

function attentionPanel() {
  const items = attentionItems(state);
  if (!items.length) return '<p class="empty-state">No decisions need attention this shift.</p>';
  return `<section class="panel attention" aria-label="Decisions needing attention">${items.map(item =>
    button('attention', '', `<strong>${escape(item.title)}</strong><span>${escape(item.reason)}</span>`, 'attention-row',
      `data-option="${item.action}" data-value="${escape(item.value ?? '')}"`)).join('')}</section>`;
}

function waitingLeadPanel() {
  return state.leads.map(({notice}) => {
    const block = reliefClerkBlock(state, notice.id);
    const closed = notice.deadline < state.shift + 2;
    return `<section class="panel" id="${escape(notice.id)}" aria-label="Waiting lead"><div class="teams-body">
      <strong>${escape(REVIEWS[notice.review].title)} · ${closed ? 'intake closed' : 'waiting'}</strong>
      <p>${escape(routeLabel(notice))}. Decision due Shift ${count(notice.deadline)}. ${notice.held ? 'The forgery challenge holds this copy until the verdict.' : closed ? 'The interview window has closed. The finding will be filed at the shared deadline.' : 'The desk takes the notice when free.'} An unexamined disruption costs ${isCityCase(notice.type) ? '36 budget and 10 trust' : '18 budget and 5 trust'}.</p>
      ${(state.shift > notice.shift || state.standing?.terms === 'independent') && !notice.held && !closed ? button('relief-clerk', '', `Hire relief clerk · ${RELIEF_CLERK_COST} budget`, 'primary-button', `data-value="${escape(notice.id)}" ${block ? 'disabled' : ''}`) : ''}
      ${closed ? '' : `<p>${block || `The clerk can open the review now. Hire by Shift ${count(notice.deadline - 2)}.`}</p>`}
    </div></section>`;
  }).join('');
}

function render() {
  const expanded = [...app.querySelectorAll('details[data-fold][open]')].map(el => el.dataset.fold);
  const reading = state.reading ??= {};
  reading.encountered = [...new Set([...(reading.encountered ?? []), ...encounteredLessons(state)])];
  const focusedSummary = document.activeElement?.closest('summary')?.parentElement.dataset.fold;
  const focused = document.activeElement?.closest('button[data-action]');
  const focusKey = focused && [focused.dataset.action, focused.dataset.value, focused.dataset.delta, focused.dataset.option].join('|');
  const [title, subtitle] = TITLES[tab];
  app.innerHTML = `${header()}
    <main id="main"${watching ? ' class="watch-view"' : ''}>
      <div class="page-heading">
        <div class="heading-copy"><h1>${title}</h1><p>${subtitle}</p></div>
        <div class="heading-actions">
          ${tab === 'network' ? button('watch', watching ? 'Exit watch mode' : 'Watch the network', `${icon(watching ? 'x' : 'eye')} <span>${watching ? 'Exit watch' : 'Watch network'}</span>`,
            `text-button watch-button${watching ? ' chosen' : ''}`, `aria-pressed="${watching}"`) : ''}
          <span class="save-indicator"><i></i>${savedOnDevice ? 'Saved on this device' : 'Session only'}</span>
        </div>
      </div>
      ${returnNotice()}
      ${tab === 'teams' || tab === 'archive' || watching ? '<div data-lesson></div>' : ''}
      ${page()}
      ${tab === 'assessments' ? waitingLeadPanel() : ''}
      ${tab === 'network' || tab === 'teams' ? disclosure('resources', 'Bureau resources & away work', metrics() + awayWork()) : ''}
    </main>`;
  for (const el of app.querySelectorAll('details[data-fold]')) {
    if (expanded.includes(el.dataset.fold)) el.open = true;
    if (focusedSummary === el.dataset.fold) el.firstElementChild.focus({ preventScroll: true });
  }
  refreshLesson();
  if (focusKey) {
    [...app.querySelectorAll('button[data-action]')].find(({ dataset }) =>
      [dataset.action, dataset.value, dataset.delta, dataset.option].join('|') === focusKey)?.focus({ preventScroll: true });
  }
  updateClock();
}

let displayedLesson;
let lessonShift;
function refreshLesson() {
  const slot = app.querySelector('[data-lesson]');
  if (!slot) return;
  const file = slot.closest('.assessment-panel') ? activeCase() : undefined;
  const expanded = file && [...app.querySelectorAll('.assessment-body > details[open]')].at(-1)?.dataset.fold;
  const section = expanded?.split('-')[0];
  const canChoose = !!file && interviewCapacity(state, file.districtId) > 0 && interviewSlots(state, file, state.shift + 1).length > interviewCapacity(state, file.districtId);
  const key = nextLesson(state, { tab, file, section, canChoose });
  if (key && (lessonShift !== state.shift || !displayedLesson || displayedLesson === key)) {
    displayedLesson = key;
    lessonShift = state.shift;
    const [title, body] = lessons[key];
    slot.innerHTML = `<aside class="lesson"><strong>${title}</strong><p>${body}</p>${button('tip-dismiss', '', 'Got it', 'text-button', `data-value="${key}"`)}</aside>`;
  } else slot.replaceChildren();
}

app.addEventListener('toggle', e => {
  if (e.target.matches('.assessment-body > details')) refreshLesson();
}, true);

function chooseCase(id) {
  const assessment = openCases().find((item) => item.id === id) ?? state.pending.find(p => p.assessment.id === id)?.assessment;
  if (!assessment) return;
  selectedCase = id;
  selectedDistrict = assessment.districtId;
}

app.addEventListener('change', event => {
  if (event.target.id === 'file-picker') {
    chooseCase(event.target.value);
    render();
    document.querySelector('#file-picker')?.focus({ preventScroll: true });
    return;
  }
  if (event.target.id !== 'source-filter') return;
  selectedSource = event.target.value;
  render();
  document.querySelector('#source-filter')?.focus();
});

app.addEventListener('click', (event) => {
  const target = event.target.closest('button[data-action]');
  if (!target || target.disabled || offscreen || document.hidden) return;
  step(Date.now());
  const { action, value, option, delta } = target.dataset;
  let message = '';
  switch (action) {
    case 'tip-dismiss': {
      const reading = state.reading ??= {};
      reading.seen = [...new Set([...(reading.seen ?? []), value])];
      reading.dismissedAt = state.shift;
      break;
    }
    case 'routes': selectedSource = undefined; view('archive'); break;
    case 'attention':
      view(option === 'terms' ? 'archive' : 'assessments');
      if (option === 'terms') (state.reading ??= {}).reviewRead = state.standing.reviews;
      else if (value && option !== 'queue') chooseCase(value);
      break;
    case 'source':
      selectedSource = value;
      view('archive');
      break;
    case 'ask-source': state = requestInterview(state, value, option); break;
    case 'cut-source': state = cutSource(state, value); break;
    case 'recruit-source': {
      const next = recruitSource(state, value);
      if (next !== state) selectedSource = 'recruit-' + state.directory.next;
      state = next;
      break;
    }
    case 'tab':
      selectedSource = undefined;
      view(value);
      break;
    case 'view':
      mapView = value;
      break;
    case 'watch':
      watching = !watching;
      if (watching) window.scrollTo(0, 0);
      break;
    case 'district':
      caseSelector(value);
      message = `${districtById[value].name} selected.`;
      break;
    case 'network-district':
      caseSelector(value);
      view('network');
      break;
    case 'trace': {
      const file = state.assessments.find(a => noticeKey(a) === value) ?? state.pending.find(p => noticeKey(p.assessment) === value)?.assessment;
      view(file ? 'assessments' : 'archive');
      if (file) chooseCase(file.id);
      break;
    }
    case 'case':
      chooseCase(value);
      break;
    case 'provenance': state = investigate(state, value, option); break;
    case 'respond': {
      const next = respond(state, value, option);
      if (state !== next) {
        selectedCase = undefined;
        message = 'Response recorded. Its outcome will be logged when the assessment closes.';
      }
      state = next;
      break;
    }
    case 'relief-clerk': {
      const next = hireReliefClerk(state, value);
      if (next !== state) {
        state = next;
        view('assessments');
        chooseCase(state.assessments.find(a => a.review && a.notice.id === value).id);
        message = 'The relief clerk opened the review.';
      }
      break;
    }
    case 'contact': state = bookContact(state, value); break;
    case 'team': {
      const next = assignTeams(state, value, Number(delta));
      if (state !== next) message = `${plural(next.assignments[value] ?? 0, 'team')} assigned to ${districtById[value].name}.`;
      state = next;
      break;
    }
    case 'recruit': {
      const next = recruitTeam(state);
      if (next !== state) message = 'New team recruited and available to assign.';
      state = next;
      break;
    }
    case 'pause':
      state.speed = state.speed ? 0 : state.liveSpeed;
      message = state.speed ? 'Shifts resumed.' : 'Shifts paused.';
      break;
    case 'speed':
      state.speed = state.liveSpeed = Number(value);
      message = `Shifts run at ${state.speed}× speed.`;
      break;
    case 'away-work':
      state.awayEnabled = !state.awayEnabled;
      message = state.awayEnabled ? 'Away work is on.' : 'Away work is off.';
      break;
    case 'advance':
      state = advanceShift({ ...state, elapsed: 0 });
      message = `Shift ${count(state.shift)}.`;
      break;
    case 'dismiss-return':
      returnReport = undefined;
      break;
  }
  save();
  render();
  if (['attention', 'case', 'trace', 'routes'].includes(action)) {
    const fold = action === 'routes' ? 'archive-routes' : option === 'terms' ? 'bureau-standing' : ['register', 'witness'].includes(option) ? (option === 'register' ? 'origin-' : 'witness-') + value : null;
    const el = fold ? [...app.querySelectorAll('[data-fold]')].find(d => d.dataset.fold === fold)
      : option === 'queue' ? document.getElementById(value) : option === 'docket' ? app.querySelector('.dossier-panel') : app.querySelector('.assessment-panel');
    if (el) {
      if (fold) el.open = true;
      el.scrollIntoView({ block: 'start' });
    }
  }
  if (message && announcement) announcement.textContent = message;
});

let state = newGame();
try {
  const saved = JSON.parse(localStorage.getItem(SAVE_KEY));
  if (saved?.version === state.version && saved.assignments && Array.isArray(saved.assessments) && Number.isFinite(saved.savedAt)) {
    state = migrateTimeSettings(saved);
    tab = 'network';
    if (!offscreen) completeAwayWork(Date.now());
  }
} catch {
  // Play can continue when a stored save cannot be loaded.
}
previousFrame = Date.now();
if (!offscreen) save(previousFrame);
render();
window.setInterval(() => step(Date.now()), 200);
