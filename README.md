# LoadLens — Hevy Labs entry

**One-liner:** Your Hevy log, read back to you: balance, plateaus, and a next-session prescription you approve before it's written.

**Main category:** Best Insight (€1,000). Also automatically considered for Staff Favorite (€2,500) and Community Choice (€1,500). Max combined €5,000.
**Deadline:** 2027-01-17 15:59 Beijing (2027-01-16 23:59 PST). Winners 2027-01-20.
**Rules:** https://www.hevyapp.com/labs/rules/ · **API docs:** https://developers.hevy.com/authentication

## What it does
1. **Muscle balance** — hard sets/week per primary muscle group (last 4 weeks) vs a reference target; under/over flags with the numbers shown.
2. **Plateau radar** — per-exercise estimated 1RM (Epley) trend, last 6 sessions vs previous 6; plateau / steady / progressing, with "not trained recently" kept distinct. Thresholds visible, no black box.
3. **Load signal** — weekly volume and acute:chronic ratio, explicitly labelled a rough signal, not readiness/medical.
4. **Next-session prescription** — covers the two most under-trained (but actually trained) muscles, holds load and chases reps on plateaued lifts, suggests deload on load spike. Every item carries its "why".
5. **Approved write-back** — nothing touches the user's Hevy account until they click approve; then a routine is created via `POST /v1/routines`. This is the Best Insight + Staff Favorite hook: actionable decision, user in control.

## Run
```bash
node server.js            # demo mode, mock data clearly labelled
# real OAuth:
HEVY_CLIENT_ID=... HEVY_CLIENT_SECRET=... APP_BASE_URL=https://yourapp.com node server.js
```
Zero dependencies, Node ≥18.

## OAuth (verified from official docs 2026-12-26)
- Authorize: `https://hevy.com/oauth/authorize?client_id&redirect_uri&state` (state checked, code single-use, 10 min)
- Token: `POST https://hevy.com/api/token` server-side only; access token 1h; refresh token single-use, rotate and save before use
- API: `https://api.hevyapp.com/v1/...` with `Authorization: Bearer`
- Scopes to request: `read-workout`, `read-exercise`, `modify-routine` (minimum for the feature set)
- Webhook: `workout.created`, HMAC-SHA256 signature in `Hevy-Signature`, respond 200 within 5s
- Initial integration can connect up to 10 Hevy accounts for testing; judges must be able to test with their own accounts
- One app per developer account; one main category per project
- Never put keys/secrets/tokens in the submission; never train AI on user data

## Submission path
1. Hevy OAuth app LoadLens created 2026-12-26, scopes set, placeholder redirect URI. **Done**
2. Deploy to a public HTTPS URL (webhook + redirect URI must be public).
3. Test with real account (≤10 test connections), then apply for integration review in portal.
4. Complete official Typeform submission: category Best Insight, working link, testing instructions, supporting materials/privacy info.
5. Internal deadline: submit by 2027-01-14, 72h buffer.

## Rough-work record
- 2026-12-26 chore session 8: 初稿工 商汤 SenseNova · sensenova-6.9-flash produced taglines/judge checklist/submission points.
- 核查工 Conatus · qiniu/conatus-free timed out twice (120s), no output; Muse reviewed the draft against official rules instead (no fabricated endpoints; open items kept as 待确认). Not silently fallen back to built-in model in the space.
