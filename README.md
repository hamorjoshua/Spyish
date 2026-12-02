# Spyish

Spyish is a mobile idle strategy game set in the fictional Meridian Isles. Reports arrive as the islands change. Read what each source saw, decide which cases are worth a second look, and put a limited number of field teams where they can do the most good.

## Investigating a planted notice

The Circular Office slips false service notices into ordinary circulation. Its couriers favor one delivery route at a time. In the archive, compare recent direct and relay notices, including genuine ones. The issue and verdict dates help distinguish a new courier pattern from old notices still working through the desks. Unexposed plants let the Office circulate more notices, especially when public trust is high. The chance of a plant on any one route tops out at one in three. An honest forecast can still turn out wrong. The two introductory cases and files already open in an older save keep their original rules.

Open **Notice origin, register & chain** in a case file to see the issuing desk, where copies traveled, and which press digests quoted the original. At the issuing district, a team can spend its next interview checking the register. A contact booked for the notice before it appeared can make the same lookup immediately for 4 budget. Both desks share that one result. Late entries and copying errors make a register check misleading about one time in ten.

A missing entry lets you file a forgery challenge. A successful challenge earns 6 trust, brings inspectors to that route for 12 live shifts and forces the Office to reassign its couriers. A wrongful accusation costs 8 trust. Both settle at the shared deadline. The ordinary service decision is separate: a false public advisory still costs trust. The archive identifies the plant at the verdict even when nobody challenged it.

An authentic notice can describe a real disruption. A planted notice and its linked consequence are always false. The case percentage answers “How likely is this event if the notice is genuine?” It uses the incident’s rate and independent event reports. Judge authenticity from the trail, register and archived verdicts. A register lookup can justify a challenge while leaving the event estimate unchanged. Run `node scripts/plants.js` to compare these estimates and the results of a fixed relay-challenge rule versus reading the route archive.

## Bureau standing

The Civic Commission reviews the docket after 24 more files settle. Cases sharing a verdict are counted together. Open **Bureau standing & Commission findings** in the network or archive to see the filing rules, the next review and how many recently settled notices were plants. The archive keeps the latest eight findings with counts of missed disruptions, false alerts, wrongful accusations, cuts, successful interventions and exposures.

Under supervision, publishing requires a supporting independent report. Quiet coordination remains available. An independent bureau can hire a relief clerk on the shift a copy is issued. The next finding can change either rule. A successful forgery challenge disrupts the Office’s ability to issue further plants as well as guarding the exposed route.

Couriers also seek out witnesses the bureau has repeatedly interviewed. After an established, trusted bureau exposes a plant or coordinates several confirmed interventions in one docket, a district may report an approach. Couriers choose among regulars in districts with several eligible witnesses. Busier witnesses attract more attention, but the weight of additional interviews levels off. One approached witness can begin endorsing planted reports. A second interview or register check can challenge their account. Cutting the source ends future interviews, and exposing a plant on a route through the district breaks the courier contact. The standing panel dates the district report and the archive retains the finding.

After four commission reviews and 16 confirmed interventions, reaching 75 trust earns a standing city charter. Referrals can start with a grid interruption at Crown Hill, an interchange closure at Twinbridge or a provisions recall at Easthaven. The commission can refer one major file per docket once the previous chain has closed, and consecutive referrals involve different services. The original file and its linked reviews draw on emergency funds. Commitment costs, rewards and losses are doubled. The receiving desk can forward the copy again when an interview window is available. All decisions settle on the original deadline. Dockets, referrals and Office activity advance only during live play.

Run `node scripts/stakes.js` to compare unattended play, evidence-based responses, and responses with register checks over 16 seeded two-hour sessions, including an auditing bureau that moves teams onto open cases. Pass a session count and shift count to replay a longer sample. The script also reports opening estimates and outcomes for genuine city cases by chain position.

## Learning a source’s record

Each district starts with three people available for field interviews. Their skills vary independently, and the Circular Office has a different foothold in each campaign. On an open assessment, use **Ask first** to direct the next available interviewer to a specific person. Other teams keep interviewing different sources. The request lasts one shift, so a single team can return to someone or seek a second opinion before the deadline. A file lists a name and the number of settled cases of that kind the person called correctly. Select the record to see what they said on each shift and what happened at the verdict. The archive keeps the latest 40 files per person and lifetime counts by incident. Revising a statement changes that person’s evidence on the file. Their final statement counts once at settlement.

Some people confirm planted claims unusually often. Their record includes how many planted claims they supported, alongside their calls on ordinary service events. The displayed chance assumes a genuine notice and weights every interview of its kind equally. You decide how much weight to give the person speaking.

From a source’s archive page you can cut them immediately. Their testimony stays on existing files. Recruiting into the vacancy costs 32 budget and takes six live shifts. After the introduction, recruits make district rounds on alternate shifts until they have interviewed on four settled files. Cutting an established source can leave a short-deadline case without that interview. A district always retains one available source. Play through a record-based staffing decision with `node scripts/source-records.js`.

## Following a notice

Each district has two ordinary incidents. After the introductory cases, each incident sends a copy to one of two review desks. Select a district on the map and expand **Dispatch outlook** to see how many teams each receiving desk has, whether it has room and which desk is on duty. Staffing and workload usually outweigh the duty rotation. A busy desk can still receive a copy.

A bakery, bus, stage lighting or post review can forward the notice once more if there is time. For example, a ferry suspension can fill the last bus, which can leave patients without a ride. If the notice is genuine, the three starting estimates on that route are 54%, 35% and 18% (rounded). Each step requires the previous event and its own consequence. A forwarded copy adds no independent evidence.

Select a route on the map to read the chain. Each file lists the cases, desk conditions at dispatch and shared deadline, and identifies people interviewed in multiple files. A register challenge holds further copies while the bureau waits for the verdict. Already opened cases still need decisions. A genuine disruption left unexamined can still incur recovery costs. The settled route archive keeps the branches taken by both authentic and planted notices.

When several notices are waiting, each free receiving desk takes its earliest deadline first. The fourth investigation slot is reserved for reviews. Intake closes two shifts before the verdict so each opened review has time for an interview. A relief clerk costs 12 budget and can bypass paperwork or cooldown while there are at least two shifts left. An unexamined disruption costs 18 budget and 5 trust. All cases in the chain settle on the original deadline.

Teams can book the clinic dispatcher or the Easthaven receiving porter for 36 future live shifts at 12 budget each. Check the field-team count beside each booking. An unstaffed district can still get an independent reading. A staffed district may already have enough evidence. Coverage follows the notice date. The porter covers Easthaven files and the dispatcher covers North Ward files, including incoming copies from either hop. Both contacts read tentative local plans at 78% accuracy. The dispatcher checks meal-round returns at 86%. The porter checks signed receipts (92% accuracy). The dispatcher reads a provisional list before drivers return replacement-ride slips (80%).

Run `node scripts/chains.js` to replay 128 one-hour campaigns and compare opening estimates and field interviews with outcomes for each type. It also reports expiry and outstanding notices by route. Run `node scripts/chain-choices.js` to compare booking or hiring with waiting from identical live states.

## From the harbor to the clinic

The introductory Breakwater ferry circular enters North Ward’s waiting list when it is issued. Starting the next live shift, the oldest lead opens when the clinic desk has room, any earlier case has resolved, and its cooldown has ended. If the lead is still waiting after intake, 12 budget hires a relief clerk to open it immediately during paperwork or cooldown. Respond to any open North Ward case first, and keep one of the four investigation slots available. An earlier response still settles on its original deadline. Both decisions close on the ferry’s deadline. Hire the clerk at least two shifts before the verdict to leave time to act on field reports. On expiry the archive records whether patients reached the clinic. An unexamined missed ride costs 18 budget and 5 trust. A completed ride carries no penalty. Saving and time away preserve the remaining live shifts.

Open the trip assessment to trace the circular to its Breakwater case. Before independent evidence, this ride review starts at 27%. A genuine ferry forecast holds 54% of the time and half of cancelled trips have a replacement ride. The forwarded notice and press copies contribute zero evidence about missed rides. A cancelled ferry can still have a replacement ride. Field teams can interview travelers. While both cases are open, follow the circular from the clinic file to the ferry evidence. In Teams, 12 budget buys the next 36 live shifts of dispatcher coverage. Book before the circular appears. Its clinic review opens with one independent reading, even if the booking has since ended. Around one reading in five is wrong. The booking can expire during a quiet stretch and renewing it costs another 12. You can send a confidential finding, publish a finding, or close the review.

Each case combines its starting odds with the latest independent report from each source family. When teams investigate an upcoming disruption, the typical interview accuracy is 75%, or 80% with an archive brief. Starting from 54%, one supporting interview yields 78% confidence and two independent supporting interviews yield 91%. When checking a completed clinic trip, typical interview accuracy is 88%, or 94% with a brief. On the introductory clinic case one positive interview gives 73% confidence, two give 95%, and one of each returns the estimate to 27%. The terminal watch uses 70% accuracy and the dispatcher uses 80%.

The earlier balance tables below describe campaigns before linked transport reviews changed the case mix.

## Play locally

Use Node.js 22.12 or later.

```sh
npm ci
npm run dev
```

Open the address printed by Vite. Run `npm test` for the simulation checks. Build a production copy with `npm run build` and serve `dist/` over HTTPS or localhost. Use `npm run preview` to test that copy on your machine.

The production build works offline after its first full load. On a supported phone, install it from the browser or add it to your home screen. Your network saves on the current device.

## Run the network

- **Network** shows the districts and their latest reports. Select a district to see what its teams have learned, or choose **Watch the network** to follow reports as they arrive.
- **Assessments** bring evidence, deadlines, and response costs together. **Coordinate quietly** limits the cost and reach of your response. **Issue broad advisory** can do more, with a higher cost if the reports turn out to be wrong. **Close without advisory** uses no budget. Leave an assessment open if you want teams to keep checking it.
- **Attention** takes you to decisions with a closing window or a new reason to act, including a missing register entry, an actionable queued copy, or a local witness warning.
- **Teams** lets you move field teams between districts or recruit a permanent team. More reporting in one district means fewer teams are available elsewhere. Recruitment draws from the same budget as your responses.
- **Archive** records reports, decisions, and outcomes. Open **Why this happened** on a verdict or finding to read its cause. The reading guide keeps the introductions you have acknowledged.

The opening assessment starts with a harbor circular about a possible service cancellation in Breakwater. You can respond immediately or reassign a team from another district to gather more evidence before the assessment expires.

Choose **1×**, **4×**, or **10×** to run live shifts, pause at any speed, or advance one shift at a time. A shift takes 18 seconds at 1×. Watch mode includes a 4× shortcut.

**Away work** runs independently of the live clock, even when live shifts are paused. It prepares one **archive brief** per five minutes away, up to eight briefs in storage and eight hours per absence. Partial progress carries over. When you return, one available brief can strengthen a field report per live shift. Shifts, assessments, deadlines, and responses wait for you to return. New games start with Away work on. Previously paused saves start with it off.

Run `npm run balance` to compare 200 shifts from the same opening. Two strategies ignore or dismiss every case. Two others issue a broad advisory at 85% confidence when affordable, and split four teams across the opening cases. One keeps that deployment for the full run. The other moves the teams as cases open and close. The report tracks trust, budget, cases, distinct incident titles and advisories.

## Breakwater watch experiment

A ferry suspension opens under one of two harbor rosters. The title and claim name the roster before you commit. The terminal watch files one independent report on the next shift, even with no bureau team assigned. The officer can be wrong. During cargo watch the officer is at the other quay. Move a field team to check the ferry, or reserve a standby launch for 16 budget on the opening shift. The reservation returns to the usual 32 on later shifts. Existing saved cases keep the terms they opened with.

The second table in `npm run balance` replays ferry openings from one unattended 200-shift game. Each replay starts with identical teams, treasury and open cases and ends on the ferry deadline. Waiting and moving one desk both issue a broad advisory at 74% confidence if affordable. The early reservation commits immediately. A moved team comes from a staffed open case when possible. Cash and trust columns sum differences against waiting across independent replays. “Better” and “worse” count outcomes where one resource improves or falls and the other does no worse or better, respectively.

| Watch | Cases | Move a team versus wait | Reserve immediately versus wait |
| --- | ---: | --- | --- |
| Cargo quay | 12 | Better in 9, tied in 3 | Better in 9, worse in 3 |
| Ferry terminal | 8 | Better in 2, tied in 6 | Worse in all 8 |

Run `npm run balance:sweep` for 16 different incident sequences from the regular opening deployment. The sweep excludes the fixed opening ferry and cases due after shift 200. Each comparison uses the same opening state and deadline for all choices. Both waiting and redeployment can issue an advisory when confidence reaches 74%. Booking comparisons include affordable reservations.

| Harbor roster | Cases | Moving a team improved on waiting | Immediate booking improved on waiting | Waiting improved on immediate booking |
| --- | ---: | ---: | ---: | ---: |
| Cargo quay | 181 | 96 | 93 | 88 |
| Ferry terminal | 163 | 19 | 37 | 126 |

**Decision.** Keep the two rosters. A team added value much more often when the officer was away. The next incident experiment should give a second district a distinct verification decision and measure the share of cases where redeploying a team improves the outcome. Use the same seeds and compare budget and trust through each deadline.
