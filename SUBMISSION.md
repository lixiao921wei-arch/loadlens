# LoadLens 投稿材料（Typeform + 集成审核，英文可直接粘贴）

粗活记录：2026-12-26 chore session 9，初稿工绑商汤 SenseNova、核查工绑七牛 Conatus；商汤与七牛均回空内容（reasoning 占满输出），Aether 429、Quotum 队列满，轮换落小红书 Dots · dots3-note-prev 出初稿；核查工超时未完成。Muse 复核修正初稿编造项（左右平衡、可调阈值、本地处理）后定稿如下。未静默用内置模型。

## App name
LoadLens

## Category
Best Insight

## One-liner (≤140 chars)
Your Hevy log, read back to you: muscle balance, plateaus, and a next-session prescription you approve before it's written.

## Pitch (~50 words)
LoadLens reads your Hevy workouts and answers three questions: which muscles are under-trained, which lifts have stalled, and what to do next session. Every number shows its workings, load signals are labelled as rough heuristics, and nothing is written to your account until you approve it.

## Description (~150 words)
LoadLens connects to Hevy with OAuth (read-workout, read-exercise, modify-routine) and analyses your recent training. Muscle balance compares hard sets per week for each primary muscle group over the last four weeks against a reference target, flagging under- and over-trained groups with the numbers visible. Plateau radar tracks estimated 1RM per exercise — last six sessions versus the previous six — and separates plateaued, steady, progressing, and not-recently-trained lifts, with thresholds shown rather than hidden. A load signal (weekly volume and acute:chronic ratio) is explicitly labelled a rough heuristic, not readiness or medical advice. From these, LoadLens drafts a next-session prescription: cover the two most under-trained muscles, hold load and chase reps on plateaued lifts, deload on a load spike — each item with its reason. The routine is created in Hevy only after you click approve. A demo mode with clearly labelled mock data works without connecting.

## Judge testing instructions (2 minutes)
1. Open the app link. If the free host was asleep, the first load may take up to a minute; refresh once if needed.
2. Click "Try the demo" — mock data, clearly labelled — to see balance, plateau radar, load signal, and the prescription instantly.
3. Click "Connect Hevy" and authorize with your own Hevy account (read-workout, read-exercise, modify-routine).
4. Check Muscle balance: sets/week per muscle vs the white reference tick, under/over flags.
5. Check Plateau radar: e1RM trend, % change, and status per exercise.
6. Read the next-session prescription and its reasons. Nothing has been written yet.
7. Click "Approve & write to Hevy routine", then open Hevy — the routine appears in your routines. Delete it there if you don't want to keep it.
Note: accounts with very few logged workouts will show sparse balance/plateau data; the demo shows the full experience.

## Privacy statement (form field)
LoadLens accesses Hevy data only after OAuth authorization: workouts and exercise templates to compute insights, and routine creation only on explicit user approval. No workout database is kept — OAuth tokens live in an encrypted HttpOnly cookie in the user's browser, analysis runs per request, and results are not retained. User data is never used to train AI models, never sold, and never shared with advertisers. Demo mode uses labelled mock data and accesses no account. Users can disconnect by clearing the cookie or revoking access in Hevy. Full policy: <APP_BASE_URL>/privacy

## AI disclosure
Built with AI assistance (allowed by the rules). No AI model is trained on user data; insights are deterministic calculations (set counting, Epley e1RM, volume ratios) with visible thresholds.

## Scopes justification
- read-workout: training history for balance/plateau/load analysis.
- read-exercise: primary muscle group per exercise template.
- modify-routine: create the suggested routine only after explicit approval.

## 待填
- <APP_BASE_URL> 部署后替换；工作链接、隐私链接、redirect URI、webhook 同步更新。
- 投稿前逐项核：链接可开、demo 可用、真实账号 OAuth 通、批准写回成功、隐私页可达、无 Key/Secret/Token 出现在表单。
