# snapbook-benchmark
A comparison of different LLMs building Snapbook, a React photo book creation app. Explore each model's implementation, execution time, and final results.

## Structure

```
index.html        The results page
results.js        ← the data: one entry per model run
site/             Page styles and script (no need to touch)
models/
  <folder>/       ← one folder per model with its built app (index.html + assets)
```

## Adding a model's result

1. Build that model's app with relative asset paths (Vite: `npx vite build --base=./`)
   and copy the output into `models/<folder>/`. See [models/README.md](models/README.md).
2. Add an entry to `results.js`:

   ```js
   {
     model: "Qwen3-Coder 30B A3B",
     folder: "qwen3-coder-30b",
     duration: "1h 24m",
     date: "2026-12-06",
     status: "works",           // works | partial | broken
     notes: "Drag-and-drop layout is a bit buggy.",
     details: { Quantization: "Q4_K_M", Runner: "LM Studio" },
   },
   ```

Only `model`, `folder` and `duration` are required.

## Running locally

The built React apps load as ES modules, which browsers block from `file://`,
so serve the folder:

```sh
npm start
# open http://localhost:3000   (PORT=8080 npm start for another port)
```

No `npm install` needed: `server.js` uses only Node's built-in modules.

It is a static site, so GitHub Pages works as-is (`.nojekyll` is included).
