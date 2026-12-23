# Hackathon design candidate

Entry artwork: concept-c-entry.svg. Runtime rig and town changes are in index.html. Alpine loader now included directly. Preserve existing gameplay and saves; integrate with muse/gameplay using a separate staging branch, resolving index.html changes by function rather than overwriting either side. Do not merge main without approval.

Draft geometry and vector art approximate Concept C; original character sheets, full expanded map, home variants and interior floors are outstanding. Existing stadium remains. Browser screenshots and gameplay regression tests not yet run. Run node tests/gameplay.test.cjs and capture entry, town and mobile after integration. Existing tests/ui-alpine.py inserts the loader manually; remove that fixture injection when testing this candidate to avoid double mount.
