# CF 2027 — standalone static site

Static site. No build step. `index.html` is the root app at `/`.

```
index.html          page shell (fonts, React 18.3.1 from jsDelivr with unpkg fallback, SRI-pinned)
app/app.js          the full site: component templates (window.__COMPS), logic (window.__CLS)
                    and the small template runtime that mounts it into #app
assets/*.webp       bird emblem pieces (14), emblem, CBIT + DDC logos (lossless)
vercel.json         security headers (CSP etc.) and cache headers
```

Vercel compresses `app/app.js` on the fly, so it is kept readable in the repo.

## Editing notes

Edit the separate templates, styles, and logic in `src/`, then run `node tools/build.mjs` and commit its generated files. The bootstrap loads the application as a same-origin external script so the existing CSP applies. Keep the CDN fallback URLs and integrity hashes paired if React is updated.

## Protected preview (recommended before any production release)
The folder is linked to the Vercel project `cf-2027` (`.vercel/project.json`, not committed).
Vercel Authentication is on for all deployment URLs except custom domains, so a preview is only
viewable by signed-in members of the Vercel team.

```
npx vercel@latest deploy          # preview deployment, no --prod
```

The command prints a `*.vercel.app` preview URL. Share it only with team members, or create a
Shareable Link in the deployment's Share menu for a specific reviewer.

Note: the CSP does not allow the Vercel Toolbar (vercel.live), so preview comments are off.
Add `https://vercel.live` to `script-src`, `connect-src` and `frame-src` if you want them.

## Production
Only after the preview is approved:
```
npx vercel@latest deploy --prod
```
Making the site public means changing Project Settings → Deployment Protection, which is a
separate, deliberate decision.
