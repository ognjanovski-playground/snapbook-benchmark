# models/

One folder per model run, each holding that model's **built** Snapbook app.

```
models/
  qwen3-coder-30b/
    index.html
    assets/
      index-abc123.js
      index-def456.css
  deepseek-coder-v2/
    index.html
    assets/...
```

The folder name must match the `folder` field of the entry in `../results.js`.

## Build so it works from a subfolder

The apps are served from `models/<folder>/`, not from the site root, so asset
paths in the build must be **relative**.

**Vite** (most common): build with a relative base:

```sh
npx vite build --base=./
# or set `base: './'` in vite.config.js
```

**Create React App**: add `"homepage": "."` to `package.json`, then `npm run build`.

Then copy the contents of `dist/` (Vite) or `build/` (CRA) into `models/<folder>/`.

## Things to check

- **Routing:** `BrowserRouter` breaks in a subfolder after a page reload. If the
  app uses React Router, `HashRouter` works everywhere. Otherwise set
  `basename="/models/<folder>"` and expect deep links to 404 on static hosts.
- **Shared storage:** every app runs on the same origin, so they share
  `localStorage` / IndexedDB. If two models use the same key (for example
  `snapbook`), their saved data overlaps. Clear site data if something looks odd.
- **Screenshot (optional):** put a `screenshot.png` in the folder and set
  `screenshot: "models/<folder>/screenshot.png"` to show it on the card instead
  of a live preview.
