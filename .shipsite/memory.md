# Site memory

<!-- site-memory/1 -->

What this site's agents (the engineer, its repairs, the designer and the maker) decided and learned, so a mistake fixed once stays fixed.
Every build, repair and design run reads it first. It is your file: edit, add or delete any line, and add sections of your own.
One line per entry: `- date · what — why: reason (from where)`.
An owner decision that relays your words reads `- date · intent — owner's words: "…" — examples, not rules: … — why: …`: your words kept verbatim, the intent in one sentence, and what you named only as an example.

## Owner decisions
_(none yet)_

## Never do
_(none yet)_

## Product decisions
- 2026-12-26 · 首页首屏只有一行 H1 与白色工具卡（左侧投递区 + 单位/成品宽/成品高/出血四个字段 + 唯一洋红主按钮，More options 折起容差与 Load demo batch，右/下方为 runner 与结果区），操作前结果区不预置示例；叠图和刻度由代码绘制 SVG，全站只有 /images/proof-sheets-counter.png 一张照片挂在首页 specification 段（open-collection，回退为 a — why: 工具型首屏规则与图像能力限制（本轮无图像生成钥匙、图库仅 Pexels）决定了可用图片只有这一张；带标记的图形（叠图、CSV 字段、刻度）不能由图片承担。 (from run_71b32e78-a03-design)
- 2026-12-26 · 品牌方向是「Press Keylines」：整幅流程洋红 #C4146B 印场托白色工具卡，全站唯一样式母题是实线洋红成品框 / 虚线印青 #17687A 出血框；标题 Sora、正文 IBM Plex Sans，地面 #F0F1EE、墨黑 #15171A。 — why: 这是 approved 的 DESIGN.md 契约（turn 2 检查通过），全站页眉、卡片、定价推荐档、叠图与页脚都沿用这套 token 与母题。 (from run_71b32e78-a03-design)

## Open issues
- 2026-12-26 · The owner's Cloudflare account is at its D1 limit (10/10 databases, all belonging to other sites), so print-batch-check's events D1 (and therefore the wrangler.toml DB binding for /api/_site/events and /api/contact) cann — why: Cloudflare API POST /accounts/<id>/d1/database answered 403 code 7406 "System limit reached: databases per account (10)"; production Worker print-batch-check has no DB binding and wrangler.toml declares none. (from run_2e8e4ba2-2f9)

## Lessons
_(none yet)_
