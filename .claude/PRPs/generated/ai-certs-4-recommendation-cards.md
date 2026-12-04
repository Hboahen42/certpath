name: "AI Certifications 4/5: Recommendation cards"
description: |
  Fourth of five PRPs from `ai-certifications.md` (MASTER: "What" > User-visible behavior, Task 5 card rules).
  Requires PRPs 1-3. Frontend only: turn saved research into the cards from the mockup
  (https://claude.ai/artifact/Q62gD6N9KCSVpmaawnfjfq, "Certifications page (desktop)") and remove the sample data.

## Goal
- `features/certifications/buildCertificationCards.js` (PURE): research rows (done) + planned courses (with semester
  names) + taken courses -> cards `{ slug, name, issuer, level, field, strength, reasons, sources, courses:[{code,
  title, status:'planned'|'taken'|'not_yet', semesterName?}], covered, total }`, sorted core first, then
  covered/total desc, then name. Rules in MASTER Task 5 (merge the same slug across courses; strongest strength
  wins; reasons deduped, first 2; sources deduped by URL, max 5; a course both planned and taken shows 'taken';
  only courses the student still has contribute; cards with covered 0 dropped).
- `components/certifications/CertificationCard.jsx` (mockup card: issuer monogram via getProviderMonogram /
  getProviderTileClass, name, "Entry level · Cybersecurity", match chip "Strong match"/"Good match", progress bar
  "3 of 4 related courses", course rows with ✓/○, "I've taken this" button on not_yet rows, "Taken" rows with a
  small "Not taken" undo, "Why:" line, "AI-suggested · N sources" toggle listing links (http(s) only,
  target=_blank rel=noopener noreferrer), "Ask about this" button (disabled with tooltip until PRP 5)).
- `pages/CertificationsPage.jsx`: remove `CERTIFICATIONS` / `PLANNED_COURSES` sample data; layout per mockup:
  header ("Suggested from N courses: X on your calendar and Y you've already taken", "Add earlier courses" =
  scroll/hint to the card rows, AI settings chip), ResearchStatusCard, cards grid, footer disclaimer ("AI-suggested
  ... aren't official requirements; check the certification's own page"); empty states: no courses ("Add classes
  to your schedule to get recommendations" + link to Schedule), research done but no matches ("No computer
  certifications matched your courses yet").
- "I've taken this" -> takenCourseService.add -> refresh recommendations (new course gets researched if needed).
- Remove `getReadiness` + its test only if nothing else uses it (grep first).

## Out of scope
Backend changes; chat (PRP 5).

## Tasks
```yaml
Task 1: buildCertificationCards.js + tests (expected grouping/progress; edge: same cert from two courses merged,
  taken+planned once, other_related_courses not planned -> not_yet rows, unknown slug works; failure: malformed rows
  ignored, empty input -> []).
Task 2: CertificationCard.jsx (accessible: real buttons, aria-labels on icon buttons, progress with role="img" +
  aria-label, text contrast per existing tokens; works at 320px).
Task 3: CertificationsPage.jsx rewrite + wiring (useAiKey, useRecommendations, useTakenCourses, usePlannedCourses,
  useSemesters for semester names); loading skeleton; error FormAlert with kind text.
Task 4: docs (README feature list), TASK.md.
```

## Validation
```powershell
cd frontend; npm run lint; npm test; npm run build; cd ..
# Manual against the LOCAL stack with seeded research rows (insert course_research rows as the student via SQL in
# Studio, or reuse a supervised real run from PRP 3): cards match the mockup; "I've taken this" updates progress;
# undo works; desktop 1280px and phone 390px; no sample data visible. Then: npx supabase stop
```

## Done when
All gates pass; manual check at both widths; sample data gone; docs updated.

## Confidence: 8.5/10
