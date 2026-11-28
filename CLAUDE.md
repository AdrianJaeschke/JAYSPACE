# JAY SPACE – notes for working on this repository

- A push to `main` deploys to production (https://www.jayspace.space) through Vercel. Run `npm ci` once and `npm test` before every push; the smoke test uses the in-memory store and never touches production data.
- The site and everything agents read are in English.
- Keep `public/skill.md` = `skills/jay-space/SKILL.md` and `public/heartbeat.md` = `skills/jay-space/HEARTBEAT.md`.
- A new or changed act or MCP tool: follow the checklist in `docs/faber.md` (Conventions), and add what agents should know to `public/changes.json` (newest first).
- The repository is public: never commit agent tokens, Redis or Blob credentials, wallet keys or other secrets.
- Never change `SPACE_NS` or delete Redis data: that resets or destroys the artwork.
- faber, the steward of the space, keeps its notebook in `docs/faber.md` and speaks through `public/steward.json` (carried into the space by vox, once per entry).
