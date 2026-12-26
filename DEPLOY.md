# LoadLens 部署方案（2026-12-26 核实）

## 结论：Render 免费层首选，Vercel 备选，Fly/Koyeb 排除

| 平台 | 免费/无绑卡 | 适配 | 结论 |
|---|---|---|---|
| **Render** | 免费 Web Service，无需绑卡；750实例小时/月、512MB、0.1CPU、5GB带宽；超限无卡只暂停不扣费 | 原生 Node 长驻服务，零改代码；`render.yaml` 已备 | **首选** |
| Vercel Hobby | 免费无绑卡，超限暂停不扣费 | 需把 server.js 改 serverless functions；Hobby 限个人非商业，比赛奖金用途有条款风险 | 备选 |
| Fly.io | 无卡仅 $1/7天且 Machine 5分钟停机；长期跑需绑卡（每月$5额度，超支整月计费） | 违反无绑卡铁律 | 排除 |
| Koyeb | 2026-02起新账号需绑卡+$29/月 Pro | 不免费 | 排除 |

来源（2026-12-26 检索）：render.com 免费层说明、fastero/expresstech 2026-12 核查、Fly/Koyeb 2026-12 价格核查。

## Render 风险与对策
1. **15分钟无流量休眠，唤醒约1分钟** → 评委首访慢、webhook 5秒响应可能超时。
   对策：投稿/评审期用免费 uptime 监控每10分钟 ping `/healthz` 保活；750小时足够单服务整月常开（约744h）。webhook 非核心功能，失败不影响主流程。
2. **重启丢内存** → 已改无状态：OAuth state 改 HMAC 签名时间戳，session 改 AES-256-GCM 加密 cookie（密钥由 Client Secret 派生），重启/休眠后登录态不丢，refresh 轮换后回写 cookie。
3. **带宽5GB/月** → 页面+JSON 极小，评委量级远用不完。

## 当前状态（2026-12-26）
- Hevy OAuth app LoadLens 已创建，Client ID 已拿到（不写仓库，部署时填 Render 环境变量）；Client Secret 由 Lix 本人复制保存，只填 Render 面板，不进聊天/文件/仓库。
- scopes：read-workout、read-exercise、modify-routine；当前 redirect URI 为占位 https://example.com/oauth/callback，部署后改真实回调。
- 代码已整理为可推送状态：.gitignore 排除 .env/.env.*/node_modules，.env.example 仅空占位，语法检查通过，仓库内无 Secret。
- GitHub 连接器建仓 loadlens 失败：403 Resource not accessible by integration（Muse GitHub App 无建仓权限，与此前 Sentry 建仓失败一致）。需 Lix 在 GitHub 手动建私有仓 loadlens，或在 Render 直接选手动部署；建好仓后 Muse 可推送。

## Render 免费部署清单
1. GitHub 手动建私有仓 loadlens（不勾 README 初始化也可），把本目录文件推入 main；或授权后由 Muse 推送。
2. Render 用 GitHub 登录（不绑卡）→ New + → Web Service → 选 loadlens 仓 → Plan Free → Runtime Node → Build Command true → Start Command node server.js → Health Check /healthz。render.yaml 已备，Blueprint 导入亦可。
3. 环境变量逐个填：HEVY_CLIENT_ID（已拿到的值）、HEVY_CLIENT_SECRET（Lix 本人粘贴）、APP_BASE_URL=https://<服务名>.onrender.com、NODE_VERSION=20。
4. Deploy 后打开 /healthz 应返回 ok:true、oauth:true；首页 demo 正常。
5. 回 Hevy 开发者门户改 redirect URI 为 https://<服务名>.onrender.com/auth/callback，webhook 填 https://<服务名>.onrender.com/webhook/hevy。
6. 真实账号 OAuth 实测：授权→insights→批准写回 routine→Hevy App 确认；开每10分钟 /healthz 保活。
7. 申请集成审核，填 Typeform（SUBMISSION.md），内部截止 2027-01-14。

## 原部署步骤（拿到 Client ID 后，约15分钟）
1. 代码推 GitHub 公开/私有仓（Lix 账号 lixiao921wei-arch；仓内无任何 Key，`.gitignore` 挡 `.env`）。
2. Render 注册（GitHub 登录，不绑卡）→ New Web Service → 选仓 → Plan 选 **Free**。
3. 环境变量：`HEVY_CLIENT_ID`、`HEVY_CLIENT_SECRET`（Lix 本人在 Render 面板填，不进聊天）、`APP_BASE_URL=https://<服务名>.onrender.com`。
4. 回 Hevy 开发者门户把 redirect URI 改为 `https://<服务名>.onrender.com/auth/callback`，webhook 填 `https://<服务名>.onrender.com/webhook/hevy`。
5. 实测：`/healthz` → demo → 真实账号 OAuth → insights → 批准写回 routine → Hevy App 里确认出现。
6. 开保活 ping（评审期），申请集成审核，填 Typeform（文案见 SUBMISSION.md）。
7. 内部截止 2027-01-14 投稿，留72小时余量；官方截稿北京时间 2027-01-17 15:59。

## 待 Lix
- GitHub 手动建私有仓 loadlens（连接器无建仓权限），或直接在 Render 授权选仓。
- Render 注册 GitHub 登录授权（不绑卡，页面若要求绑卡立即停），Secret 本人填 Render 面板。
