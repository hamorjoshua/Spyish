# Spyish

Spyish is a mobile idle strategy game set in the fictional Meridian Isles. Reports arrive as the islands change. Read what each source saw, decide which cases are worth a second look, and put a limited number of field teams where they can do the most good.

## From the harbor to the clinic

Every Breakwater ferry circular enters North Ward’s waiting list when it is issued. After the crossing is settled, the oldest eligible lead opens when the clinic desk has room, any earlier case has resolved, and its cooldown has ended. Its four-shift review concerns the original trip. Queued leads survive saving and time away.

Open the trip assessment to trace the circular to its Breakwater case. The forwarded notice and press copies contribute zero evidence about missed rides. A cancelled ferry can still have a replacement ride. Field teams can interview travelers. In Teams, spending 45 budget retains the clinic ride dispatcher for this and future reviews. The dispatcher supplies one independent trip-ledger finding on a live shift. You can send a confidential finding, publish a finding, or close the review.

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
- **Teams** lets you move field teams between districts or recruit a permanent team. More reporting in one district means fewer teams are available elsewhere. Recruitment draws from the same budget as your responses.
- **Archive** records reports, decisions, and the outcomes that later shifts reveal.

The opening assessment starts with conflicting reports about a possible service cancellation in Breakwater. You can respond immediately or reassign a team from another district to gather more evidence before the assessment expires.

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

**Decision.** Keep the two rosters. A team added value much more often when the officer was away. The North Ward experiment below uses the same seeds to test a second way to verify a report.

## North Ward clinic experiment

When a new clinic relocation assessment opens, the municipal booking register offers a second way to check the claim. Pay 12 budget to see which venue the city has booked. No field team is required. The booking can be out of date. A single reply arrives the next live shift, so there must be time to act before the deadline. The fee is charged when you request the record. Responding before it arrives closes the case without a refund. A pending request survives saving and time away. Clinic cases already open in older saves finish under their original terms.

Run `npm run balance:sweep` for the matched 16-seed comparison, or `npm run balance` for the default opening. The sweep replays 344 clinic openings with deadlines through shift 200 under each of two starting deployments. In one, North Ward keeps both starting teams. In the other, those teams cover Breakwater and Twinbridge. We replay each opening three ways. The first keeps current assignments, the second moves one team to the clinic (prefer a staffed open case), and the third buys the record. Each issues a broad advisory when visible confidence reaches 74% and funds permit. Other cases resolve unattended. Each fork ends at the clinic deadline, so the totals include effects on other districts through that shift. Replays are independent comparisons, and the deltas are sums across cases.

| Teams already at clinic | Choice compared with waiting | Better / worse / tied | Total budget change | Total trust change |
| --- | --- | ---: | ---: | ---: |
| 0 | Move one team | 190 / 41 / 113 | +5,068 | +1,936 |
| 0 | Buy the record | 169 / 175 / 0 | +2,508 | +2,120 |
| 2 | Move a third team | 21 / 19 / 304 | +14 | +17 |
| 2 | Buy the record | 14 / 330 / 0 | −4,284 | −92 |

**Decision.** Keep the register optional at 12 budget. Moving a team improved on waiting in 55% of unstaffed cases and 6% of staffed cases. With no clinic team, the register earned 184 more total trust than redeployment while spending 2,560 more budget. It beat redeployment outright in 51 of 344 cases. Buying it whenever two teams were already checking the clinic left the network worse off than waiting in 330 cases.

### What if the other district needs its team?

The donor comparison tables follow the clinic and the potential lending districts through the latest of their current case deadlines. All lending cases in this sweep closed by the clinic deadline. The original redeployment takes the first staffed open case when possible. A second policy searches first for a team in a district without an open case, then for a district that can spare a team and keep one on duty.

We tested two buying rules against that second policy. The first buys whenever the original donor would lose its only team. The second checks every staffed district and buys only when every possible donor has an open case and one team. Both rules use the visible roster, case list and treasury at the time of the decision.

| Clinic teams | Rule for buying the record | Purchases in 344 openings | Better / worse / tied versus looking for a spare team | Total budget change | Total trust change |
| --- | --- | ---: | ---: | ---: | ---: |
| 0 | First donor would lose coverage | 307 | 34 / 273 / 37 | −2,328 | +155 |
| 0 | Every donor would lose coverage | 0 | 0 / 0 / 344 | 0 | 0 |
| 2 | First donor would lose coverage | 198 | 10 / 188 / 146 | −2,397 | −47 |
| 2 | Every donor would lose coverage | 18 | 3 / 15 / 326 | −135 | +16 |

**Decision.** Check the whole roster before spending 12 to preserve coverage. With an unstaffed clinic there was a spare elsewhere in all 307 cases where the first donor appeared indispensable. With two teams at the clinic, buying in the 18 genuinely constrained openings gained 16 aggregate trust for 135 less final budget. Keep the record discretionary. The register timing comparison below tests whether an early disagreement changes the value of the record.

### When the bureau can issue an advisory for either district

The two staffing tables in `npm run balance:sweep` compare a conditional purchase with always moving a team on the same 344 openings per deployment. Both plans use a free team first. **Case first** otherwise takes a team from the first staffed open case when possible, matching the previous benchmark's donor order. **Protect staffing** checks other staffed districts with no open case first, then open cases with at least two teams, then open cases with one. Ties use the saved district or assessment order. For each donor rule, the conditional plan buys the record only when the planned transfer would leave its donor case with no team and the request is available.

Each pair starts from the same saved opening. Both replays may issue a broad advisory for the original clinic and original donor assessment at 74% visible confidence when affordable. They consider the earlier deadline first and continue through the later deadline. All other cases resolve unattended. The opening is matched even if later incident sequences diverge. Changes below are conditional purchase minus always moving a team. Better and worse use the network's budget and trust together. Mixed means one rose while the other fell.

| Teams at clinic | Donor rule | Registers bought | Better / worse / tied / mixed | Total budget change | Total trust change |
| ---: | --- | ---: | ---: | ---: | ---: |
| 0 | Case first | 307 | 45 / 260 / 37 / 2 | −2,115 | +292 |
| 0 | Protect staffing | 0 | 0 / 0 / 344 / 0 | 0 | 0 |
| 2 | Case first | 198 | 17 / 181 / 146 / 0 | −2,133 | +65 |
| 2 | Protect staffing | 18 | 3 / 15 / 326 / 0 | −69 | +35 |

The case outcomes track the original assessment IDs. A missed disruption is a confirmed disruption with neither an advisory nor local backup. A false alert is a broad advisory for a claim that later cleared. Negative changes mean fewer such outcomes.

| Teams at clinic | Donor rule | Clinic missed disruptions | Donor missed disruptions | Clinic false alerts | Donor false alerts |
| ---: | --- | ---: | ---: | ---: | ---: |
| 0 | Case first | +12 | −25 | −27 | +8 |
| 0 | Protect staffing | 0 | 0 | 0 | 0 |
| 2 | Case first | +8 | −17 | −4 | +4 |
| 2 | Protect staffing | 0 | −3 | −1 | 0 |

**Decision.** Recommend checking for a free team or safe donor before buying. Protecting staffing avoided all 307 apparent conflicts in the unstaffed-clinic openings and 180 of 198 when North Ward already had two teams. Buying in the 18 remaining openings reduced missed donor disruptions by three but worsened the combined budget and trust comparison in 15 openings. Keep the register optional at 12 budget.

### Should the bureau buy after the first desks disagree?

**Wait by default when two teams are already checking the clinic.** A disagreement can justify buying an independent source if avoiding a false public alert matters enough to spend 12 budget. The sweep found a cost even with that narrower rule.

Run `npm run balance:sweep` for the two final tables or `npm run balance` for the opening seed. The timing experiment replays 344 matched, two-team clinic openings from 16 seeded 200-shift timelines. It holds the roster fixed. Each replay can issue a broad advisory at 74% visible confidence if affordable. Other cases resolve unattended. The three choices are to wait, buy at opening, or wait one shift and buy only when field desks A and B give opposite accounts. The last rule reads their first reports while the case is still open and checks the ordinary price and reply deadline. Only the field reports count toward disagreement. Incident truth is used to score the resolved case.

| Purchase policy vs waiting | Records bought | Better / worse / tied on budget and trust | Net budget | Net trust | Missed clinic disruptions | False clinic alerts |
| --- | ---: | --- | ---: | ---: | ---: | ---: |
| Buy at opening | 344 | 14 / 330 / 0 | −4,284 | −92 | +14 | −4 |
| Buy after the first desks disagree | 86 | 11 / 75 / 258 | −642 | +71 | +1 | −4 |

The deltas sum independent comparisons through the clinic deadline. A missed disruption is a confirmed disruption with no advisory or local backup. A false alert is a broad advisory for a claim that clears. On the 86 purchases after disagreement, 11 beat waiting on budget and trust together and 75 did worse. The other 258 openings tied. The price of the 86 requests totals 1,032 budget. The net column also includes the resulting responses, income and settlements.

### What if no district can spare a team?

The last table revisits the 18 two-team openings in which every transfer would uncover an active case. Both the clinic and the original donor case can receive an advisory at the same 74% threshold, and every option runs through both deadlines. Staff can stay where they are for free, stay in place and buy the record, or send a third team to the clinic.

| Choice vs leaving the teams in place | Better / worse / tied | Net budget | Net trust | Missed clinic disruptions | Missed donor disruptions | False clinic alerts |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| Move the third team | 0 / 3 / 15 | −81 | −24 | 0 | +3 | 0 |
| Buy the record at opening | 1 / 17 / 0 | −150 | +11 | 0 | 0 | −1 |

**Decision.** Leave both districts staffed. Buying can serve a specific trust or false-alert goal, but moving the third team produced three additional missed donor disruptions and improved neither resource in any of the 18 comparisons. The earlier donor tables also include a clinic-only advisory rule, which explains their different budget and trust totals.

**Handoff.** The combined clinic review includes both staffing experiments and the timing rules. Reproduce it with `npm test`, `npm run balance`, `npm run balance:sweep`, and `npm run build`. For a deterministic timing check, leave the opening roster in place through shift 67 of a fresh game. The two North Ward field desks disagree on shift 68. A record requested then is due on shift 69, ahead of the shift 71 deadline.
