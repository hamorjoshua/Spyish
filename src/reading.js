import { REVIEWS, isCityCase } from './incidents.js';
import { noticeKey, provenanceOptions } from './provenance.js';
import { RELIEF_CLERK_COST, reliefClerkBlock } from './sim.js';
import { REVIEW_SIZE } from './standing.js';

export function attentionItems(state) {
  const items = [];
  const challenges = new Set();
  for (const file of [...state.assessments].sort((a, b) => a.deadline - b.deadline)) {
    const soon = file.deadline - state.shift <= 2;
    const key = noticeKey(file);
    const challenge = !challenges.has(key) && provenanceOptions(state, file).challenge;
    if (challenge) challenges.add(key);
    if (challenge || soon) items.push({ action: challenge ? 'register' : 'file', value: file.id, title: file.title,
      reason: challenge ? `Missing register entry. Consider a challenge before Shift ${file.deadline}.`
        : `Response due Shift ${file.deadline}. ${file.deadline === state.shift + 1 ? 'Last chance to decide.' : 'One interview shift remains.'}` });
  }
  for (const { notice } of state.leads) {
    if (notice.held || notice.deadline < state.shift + 2 || state.budget < RELIEF_CLERK_COST) continue;
    const block = reliefClerkBlock(state, notice.id);
    if (!block) items.push({ action: 'queue', value: notice.id, title: REVIEWS[notice.review].title, reason: `Waiting for a desk. Decide whether to hire a relief clerk by Shift ${notice.deadline - 2}.` });
    else if (block.startsWith('Respond to')) {
      const blocker = state.assessments.find(f => f.districtId === REVIEWS[notice.review].district);
      items.push({ action: blocker ? 'file' : 'docket', value: blocker?.id, title: REVIEWS[notice.review].title, reason: block });
    }
  }
  const warning = state.standing?.witnessReport;
  const local = warning && !warning.disrupted && state.assessments.find(f => f.districtId === warning.district && f.deadline > state.shift + 1);
  if (local) items.push({ action: 'witness', value: local.id, title: local.title, reason: `Couriers approached local witnesses on Shift ${warning.shift}. Compare records before the next interview.` });
  const remaining = REVIEW_SIZE - (state.standing?.docket.files ?? 0);
  if (remaining <= 3 && state.assessments.length && state.reading?.reviewRead !== state.standing.reviews) items.push({
    action: 'terms', title: 'Civic Commission', reason: `Check the docket before your next filing. Review in ${remaining} settled file${remaining === 1 ? '' : 's'}.` });
  return items;
}

export const lessons = {
  review: ['Your first linked review', 'The receiving desk asks a new question. A forwarded notice adds no independent evidence. Both decisions close on the original deadline.'],
  contact: ['Booking a district contact', 'Book before a notice arrives. The contact can then check the district record even without a field team.'],
  register: ['Checking the issuing register', 'A lookup checks who issued the notice. A missing entry can justify a challenge. The event estimate still assumes a genuine notice.'],
  plant: ['A plant in the archive', 'The verdict identifies a Circular Office notice. Compare settled routes before deciding where to spend the next register check.'],
  witness: ['Choosing an interview', 'Ask first sets the next interview. A witness’s latest statement replaces their earlier one on this file. Their record shows how past calls settled.'],
  chain: ['A third case on the same notice', 'The third event needs both earlier links to hold. All three desks share the first deadline. Open Notice origin, register & chain to follow the copies.'],
  commission: ['Your first Commission finding', 'The Commission counts settled decisions. Open Commission terms to see which filings are allowed and the record behind the finding.'],
  pressure: ['Couriers approached witnesses', 'The warning identifies a district. Compare local sources’ settled endorsements before choosing whom to interview.'],
  city: ['Your first city inquiry', 'The charter gives this inquiry and its reviews double stakes. Check each response cost before committing emergency funds.'],
};

// Remember public milestones even when another file has the reader's attention.
export function encounteredLessons(state) {
  const files = [...state.assessments, ...state.pending.map(p => p.assessment)];
  const origins = Object.values(state.origins ?? {});
  return [
    [files.some(f => f.review), 'review'],
    [Object.values(state.coverage ?? {}).some(Boolean), 'contact'],
    [origins.some(o => o.request || o.check), 'register'],
    [files.some(f => f.nextSource), 'witness'],
    [origins.some(o => o.hops?.length === 2), 'chain'],
    [state.routeArchive?.some(r => r.planted), 'plant'],
    [state.standing?.reviews, 'commission'],
    [state.standing?.witnessReport, 'pressure'],
    [files.some(f => isCityCase(f.type)), 'city'],
  ].filter(([observed]) => observed).map(([, key]) => key);
}

export function nextLesson(state, context) {
  const read = state.reading ?? {};
  if (read.dismissedAt === state.shift) return;
  const { file, tab, section } = context;
  const chain = file && state.origins?.[noticeKey(file)]?.hops?.length === 2;
  const city = file && isCityCase(file.type);
  const candidates = [
    [city, 'city'], [chain, 'chain'], [file?.review, 'review'],
    [section === 'origin' && file && state.origins?.[noticeKey(file)], 'register'],
    [section === 'witness' && file && context.canChoose, 'witness'],
  ];
  const complexOpen = state.assessments.some(f => isCityCase(f.type) || state.origins?.[noticeKey(f)]?.hops?.length === 2);
  if (!city && !chain && !complexOpen) {
    candidates.push([tab === 'teams', 'contact']);
    const quiet = !file || (!file.review && file.deadline > state.shift + 1);
    if (quiet) for (const key of read.encountered ?? []) candidates.push([true, key]);
  }
  return candidates.find(([applies, key]) => applies && !read.seen?.includes(key))?.[1];
}
