# Hackathon design candidate

Entry artwork: concept-c-entry.svg. Runtime rig and town changes are in index.html. Alpine loader now included directly. Preserve existing gameplay and saves; integrate with muse/gameplay using a separate staging branch, resolving index.html changes by function rather than overwriting either side. Do not merge main without approval.

Draft geometry and vector art approximate Concept C; original character sheets, full expanded map, home variants and interior floors are outstanding. Existing stadium remains. Browser screenshots and gameplay regression tests not yet run. Run node tests/gameplay.test.cjs and capture entry, town and mobile after integration. Existing tests/ui-alpine.py inserts the loader manually; remove that fixture injection when testing this candidate to avoid double mount.

## Muse staging integration 23 Dec 2026
Merged codex/design 5611997 into staging (conflicts: index.html, docs/CLAUDE-1.2-PROGRESS.md, tests/ui-alpine.py; resolved preserving staging gameplay/receipts/settlement, single alpine.js loader, test fixture already guards duplicate injection). Completed from approved Notion text spec + Codex draft: Concept C playable Yeti (white faceted fur, blue face, orange scarf), Concept C entry SVG, Alpine Valley snow/peaks/teal buildings, Lifestyle Hub two-storey with upstairs gym/football lounge/games actions, three selectable home exteriors persisted in save. Original Notion archive attachments were not extracted (execution-risk check); full-resolution sheets remain outstanding pending explicit approval to process them.
