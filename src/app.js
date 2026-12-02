import '@fontsource-variable/manrope';
import '@fontsource-variable/space-grotesk';
import './style.css';
import { icon } from './icons.js';
import {
  CONTACT_COST, retainClinicContact, ARCHIVE_BRIEF_LIMIT, AWAY_WORK_MS, CLINIC_REGISTER_COST, DISTRICTS, HQ, LIVE_SPEEDS, SHIFT_MS, advanceShift,
  assignTeams, availableTeams, catchUp, clinicRegisterFinding, migrateTimeSettings, newGame, recruitTeam,
  recruitmentCost, registerRequestBlock, requestClinicRegister, respond, responseOptions,
} from './sim.js';

const SAVE_KEY = 'spyish-meridian-v1';
const TABS = [
  ['network', 'Network', 'network'],
  ['assessments', 'Assessments', 'file-search'],
  ['teams', 'Teams', 'users-round'],
  ['archive', 'Archive', 'archive'],
];
const TITLES = {
  network: ['Meridian network', 'Follow district reports and act on the assessments that matter.'],
  assessments: ['Assessments', 'Weigh the evidence, uncertainty, and cost of each response.'],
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

let tab = 'network';
let mapView = 'map';
let watching = false;
let selectedDistrict = 'breakwater';
let selectedCase;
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
  return `<header class="site-header">
    <div class="header-inner">
      ${button('tab', 'Spyish home', `<span class="wordmark-icon">${icon('radar')}</span><span class="wordmark-copy">Spyish</span>`, 'wordmark', 'data-value="network"')}
      <nav class="main-nav" aria-label="Game views">
        ${TABS.map(([id, title, glyph]) => button('tab', title, `${icon(glyph)}<span>${title}</span>`, `nav-button${tab === id ? ' active' : ''}`,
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
    ${entries.map(({ type, title, detail, shift }) => `<article class="archive-entry">
      <span class="archive-icon ${escape(type)}">${icon(EVENT_ICONS[type] ?? 'radio')}</span>
      <div class="archive-copy"><h3>${escape(title)}</h3>${detail ? `<p>${escape(detail)}</p>` : ''}</div>
      <time>Shift ${count(shift)}</time>
    </article>`).join('')}
    ${entries.length ? '' : '<p class="empty-state">The archive fills as reports arrive and cases resolve.</p>'}
  </div>`;
}

function archivePanel(full = false) {
  const entries = state.history ?? [];
  return `<section class="panel archive-panel" aria-labelledby="archive-title">
    <div class="panel-header">
      ${heading('archive-title', full ? 'Intelligence archive' : 'Latest reports', 'archive')}
      ${full ? '' : button('tab', '', `Open archive ${icon('arrow-right')}`, 'text-button', 'data-value="archive"')}
    </div>
    ${archiveEntries(full ? entries : entries.slice(0, 3))}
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
  return ['Evidence is mixed', 'warn'];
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

function confidenceCard(assessment) {
  const [label, tint] = uncertainty(assessment.confidence);
  return `<section class="confidence-card" aria-label="Confidence in the claim">
    <div class="confidence-heading"><div><h3>Confidence in the claim</h3><p>${label}</p></div>
      <strong class="confidence-value">${count(assessment.confidence)}<small>%</small></strong></div>
    <div class="confidence-meter ${tint}" role="meter" aria-label="Confidence in the claim" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${assessment.confidence}">
      <div style="width:${assessment.confidence}%"></div>
    </div>
  </section>`;
}

function caseEvidence(assessment) {
  const recent = assessment.evidence.slice(-3).reverse();
  return `<section class="evidence-block">
    <div class="subheading"><h3>Evidence received</h3><span>${plural(assessment.evidence.length, 'report')}</span></div>
    <ul class="evidence-list">
      ${recent.map((evidence) => {
        const repeated = assessment.evidence.some((earlier) => earlier.family === evidence.family && earlier.shift < evidence.shift);
        const indication = repeated ? evidence.source === 'Local press digest' ? 'Repeats earlier source' : 'Same source' : evidence.score > 0 ? 'Supports' : evidence.score < 0 ? 'Contradicts' : 'Background only';
        return `<li>
          <span class="evidence-icon">${icon(repeated ? 'layers' : 'radio')}</span>
          <div><strong>${escape(evidence.source)}</strong><p>${escape(evidence.detail)}</p></div>
          <time>Shift ${count(evidence.shift)}<br><small class="evidence-status">${indication}</small></time>
        </li>`;
      }).join('')}
    </ul>
    ${!assessment.evidence.length ? '<p class="empty-state">The bureau is waiting for an initial report.</p>' : ''}
  </section>`;
}

function assessmentPanel(assessment) {
  const options = assessment ? responseOptions(state, assessment.id) : [];
  const district = assessment ? districtById[assessment.districtId] : undefined;
  return `<section class="panel assessment-panel" aria-labelledby="assessment-panel-title">
    <div class="panel-header">
      ${heading('assessment-panel-title', 'Active assessment', 'file-search')}
      ${assessment ? `<span class="chip ${assessment.deadline - state.shift <= 1 ? 'urgent' : 'warn'}">${icon('clock-3')} ${remainingTime(assessment)}</span>`
        : '<span class="chip steady">No active cases</span>'}
    </div>
    ${assessment ? `<div class="assessment-body">
      <div class="assessment-meta">${icon('map-pin')} ${district.name}</div>
      <h3 class="assessment-title">${escape(assessment.title)}</h3>
      <p class="assessment-summary">${escape(assessment.summary)}</p>
      ${confidenceCard(assessment)}
      ${assessment.transport ? `<details><summary>Trace harbor circular · Shift ${count(assessment.notice.shift)}</summary><p>Breakwater ferry suspension · ${escape(assessment.notice.caseId)}. The harbor office reported a possible suspension of the late ferry. Forwarded copies add no evidence about the patients.</p></details>` : ''}
      ${assessment.dispatcherReport ? `<p><strong>Clinic ride ledger</strong> · ${escape(assessment.dispatcherReport.detail)}</p>` : ''}
      ${caseEvidence(assessment)}
      ${verificationRow(district)}
      ${clinicRegisterRow(assessment)}
      <section class="response-block"><div class="subheading"><h3>Response</h3></div>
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
      </section>
    </div>` : `<div class="assessment-empty"><span class="heading-icon">${icon('check')}</span><h3>No decisions pending</h3><p>District reports will appear as the network runs.</p>
      ${button('advance', '', `Advance one shift ${icon('arrow-right')}`, 'text-button')}</div>`}
  </section>`;
}

function clinicRegisterRow(assessment) {
  const register = assessment.register;
  if (!register) return '';
  let detail;
  let action = '';
  if (register.status === 'filed') {
    detail = `Filed on Shift ${count(register.due)}. ${clinicRegisterFinding(register.score)}`;
  } else if (register.status === 'requested') {
    detail = `Requested. Keep the assessment open for the reply on Shift ${count(register.due)}.`;
  } else {
    const reason = registerRequestBlock(state, assessment);
    detail = reason || `Check the clinic’s venue booking without moving a team. Keep the case open for the reply on Shift ${count(state.shift + 1)}. Bookings can be out of date.`;
    action = button('clinic-register', '', `Request · ${CLINIC_REGISTER_COST} budget`, 'text-button verification-action',
      `data-value="${escape(assessment.id)}" aria-describedby="clinic-register-detail" ${reason ? 'disabled' : ''}`);
  }
  return `<div class="verification-row"><span class="heading-icon">${icon('file-search')}</span>
    <div class="verification-copy"><strong>Municipal booking register</strong><small id="clinic-register-detail">${escape(detail)}</small></div>${action}</div>`;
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
  return cases.find(({ id }) => id === selectedCase)
    ?? cases.find(({ districtId }) => districtId === selectedDistrict)
    ?? cases[0];
}

function caseSelector(districtId) {
  selectedDistrict = districtId;
  selectedCase = openCases().find((item) => item.districtId === districtId)?.id;
}

function boardPanel() {
  const reports = state.report?.reports ?? [];
  const cases = openCases();
  const showMap = watching || mapView === 'map';
  const district = districtById[selectedDistrict];
  const activeReports = reports.filter((report) => report.districtId === district.id);
  const pending = cases.filter((item) => item.districtId === district.id);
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
      <div class="panel-header">${heading('docket-title', 'Assessment queue', 'clipboard-list')}</div>
      <div class="dossier-list">${cases.length ? cases.map((assessment) => {
        const district = districtById[assessment.districtId];
        const selected = current?.id === assessment.id;
        return button('case', `Review ${assessment.title}`,
          `<span class="heading-icon">${icon(district.icon)}</span><span class="dossier-copy"><strong>${escape(assessment.title)}</strong><small>${district.name} · ${remainingTime(assessment)}</small></span><span class="case-confidence">${count(assessment.confidence)}%</span>${icon('chevron-right')}`,
          `dossier-row${selected ? ' selected' : ''}`, `data-value="${escape(assessment.id)}" aria-pressed="${selected}"`);
      }).join('') : '<p class="empty-state">No assessments are awaiting a response.</p>'}</div>
      ${state.pending.length ? `<section class="dossier-list pending-outcomes" aria-label="Pending outcomes"><h3>Pending outcomes</h3>
        ${state.pending.map(({ assessment }) => `<div class="dossier-row"><span class="heading-icon">${icon('clock-3')}</span>
          <div class="dossier-copy"><strong>${escape(assessment.title)}</strong><small>Outcome due Shift ${count(assessment.deadline)}</small></div></div>`).join('')}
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
        <dl class="teams-stats"><div><dt>Total teams</dt><dd>${count(state.teams)}</dd></div><div><dt>Assigned</dt><dd>${count(state.teams - free)}</dd></div><div><dt>Available</dt><dd>${count(free)}</dd></div></dl>
        <p>Districts report on their own. Assigned teams can corroborate those reports and change confidence before a deadline.</p>
        <h3>North Ward clinic contact</h3><p>The ride dispatcher checks the trip ledger once per transport review, even without a field team.</p>
        ${state.clinicContact ? '<p>Ride dispatcher retained</p>' : button('contact', '', `Retain dispatcher · ${CONTACT_COST} budget`, 'primary-button', state.budget < CONTACT_COST ? 'disabled' : '')}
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
  return `<div class="network-grid${watching ? ' watch-grid' : ''}">
    ${boardPanel()}
    ${watching ? watchPanel() : assessmentPanel(activeCase())}
  </div>${archivePanel()}`;
}

function render() {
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
      ${awayWork()}
      ${state.transportLeads?.length ? `<section class="panel" aria-label="Waiting leads"><div class="teams-body"><strong>Clinic transport lead waiting</strong><p>Breakwater harbor circular · Shift ${count(state.transportLeads[0].notice.shift)}. North Ward reviews the trip after the ferry case closes and the district is available.${state.transportLeads.length > 1 ? ` ${count(state.transportLeads.length)} leads queued.` : ''}</p></div></section>` : ''}
      ${metrics()}
      ${page()}
    </main>`;
  if (focusKey) {
    [...app.querySelectorAll('button[data-action]')].find(({ dataset }) =>
      [dataset.action, dataset.value, dataset.delta, dataset.option].join('|') === focusKey)?.focus({ preventScroll: true });
  }
  updateClock();
}

function chooseCase(id) {
  const assessment = openCases().find((item) => item.id === id);
  if (!assessment) return;
  selectedCase = id;
  selectedDistrict = assessment.districtId;
}

app.addEventListener('click', (event) => {
  const target = event.target.closest('button[data-action]');
  if (!target || target.disabled || offscreen || document.hidden) return;
  step(Date.now());
  const { action, value, option, delta } = target.dataset;
  let message = '';
  switch (action) {
    case 'tab':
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
    case 'case':
      chooseCase(value);
      break;
    case 'respond': {
      const next = respond(state, value, option);
      if (state !== next) {
        selectedCase = undefined;
        message = 'Response recorded. Its outcome will be logged when the assessment closes.';
      }
      state = next;
      break;
    }
    case 'contact': state = retainClinicContact(state); break;
    case 'clinic-register': {
      const next = requestClinicRegister(state, value);
      if (next !== state) message = `Booking record requested for Shift ${count(state.shift + 1)}.`;
      state = next;
      break;
    }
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
  if (message && announcement) announcement.textContent = message;
});

let state = newGame();
try {
  const saved = JSON.parse(localStorage.getItem(SAVE_KEY));
  if (saved?.version === state.version && saved.assignments && Array.isArray(saved.assessments) && Number.isFinite(saved.savedAt)) {
    state = migrateTimeSettings(saved);
    if (!offscreen) completeAwayWork(Date.now());
  }
} catch {
  // Play can continue when a stored save cannot be loaded.
}
previousFrame = Date.now();
if (!offscreen) save(previousFrame);
render();
window.setInterval(() => step(Date.now()), 200);
