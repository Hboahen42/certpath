name: "AI Certifications 5/5: Certification chat"
description: |
  Last of five PRPs from `ai-certifications.md` (MASTER: Goal 5, "Chat" behavior, chat_service + api/chat.py in
  Task 4, gotchas on privacy, untrusted output and cost). Requires PRPs 1-4.
  A chat to ask about certifications, answered by the student's own provider and key, aware of their courses and
  saved recommendations. Desktop side panel; phone "Ask" button opening a Sheet (mockup:
  https://claude.ai/artifact/Q62gD6N9KCSVpmaawnfjfq).

## Goal
- Providers gain `chat(system, turns) -> ChatReply(reply, sources)`:
  Claude: `client.beta.messages.create(..., betas=["server-side-fallback-2026-07-01"], fallbacks="default",
  system=..., tools=[web_search_20260209 max_uses 3], max_tokens=4000)`, pause_turn loop (max 3), refusal -> REFUSED;
  sources from search results/citations. OpenAI: `responses.create(instructions=system, input=turns,
  tools=[{"type":"web_search"}], include=["web_search_call.action.sources"])`; sources from url_citation annotations.
- `app/services/chat_service.py`: system prompt (CHAT_SYSTEM in MASTER prompts) built from the student's planned +
  taken course codes/titles and done research (slugs, names, reasons) only: no name, email or user id; last 12
  turns; each turn <= 4000 chars.
- `api/chat.py`: POST /api/ai/chat {messages, focusSlug?} -> rate limit 20/min -> 409 no_key without a key ->
  ChatReply; key-level AIError kinds -> 400 {"kind"}, others -> 502 {"kind"}. Nothing stored server-side.
- Frontend: `aiService.sendChat`, `components/certifications/CertificationChat.jsx` (messages in local state;
  suggestion chips "Which certification should I start with?" / "What's on the <top cert> exam?"; typing indicator;
  source chips as safe links; text rendered as plain text with line breaks, never HTML; note "Answers use your
  <Claude|ChatGPT> key. AI can be wrong; check the official exam page."); desktop panel at lg+, phone floating "Ask"
  button + Sheet; card "Ask about this" sends "Tell me about <cert> and how my courses prepare me for it." with
  focusSlug.

## Out of scope
Saving chat history; streaming responses (can come later).

## Tasks
```yaml
Task 1: provider chat() for both + tests (reply text joined; sources deduped max 6; pause_turn; refusal; errors).
Task 2: chat_service + api/chat.py + tests (no key 409; turns trimmed to 12; over-long turn 422; system prompt
  contains course codes but no email / user id (assert); key-level errors 400; rate limit).
Task 3: frontend chat component + page/card wiring; Jest tests for any pure helpers (e.g. trimTurns, chip text).
Task 4: docs (README: chat sends your typed messages + course list to your provider), TASK.md: mark the AI
  certifications work done when all five PRPs pass.
```

## Validation
```powershell
backend\.venv\Scripts\python.exe -m pytest backend\tests -v
cd frontend; npm run lint; npm test; npm run build; cd ..
# Manual (local stack): chat with a REAL key only with the user's OK; check answers show sources, text-only
# rendering, phone sheet works, errors are friendly. Then: npx supabase stop
```

## Done when
All gates pass; supervised manual check (or skipped with the user's OK); docs + TASK.md updated.

## Confidence: 8.5/10
