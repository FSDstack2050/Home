# Kanban

Shared boards for projects and tasks. Publish this folder as a private Grok Build app.

- Sign-in comes from Grok Build. There is no custom login.
- The published app stays private. People outside the team are invited onto the Grok Build team by email first. Anyone who can open the app can create and own projects, then share them with other people who can open the app.
- Data lives in the app Postgres database.
- Plain-language commands read `XAI_API_KEY` on the server. Until that secret is set, a built-in reader handles simple add, find, and move commands, still with a preview before save.
- Deadlines stay in the in-app list. There is no email or push.

```bash
env -u DATABASE_URL npm run dev
```
