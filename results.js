/*
 * Snapbook Benchmark — results
 * ----------------------------------------------------------------------------
 * Add one object per model run. The page re-renders from this array, no build
 * step needed. Then drop that model's built React app into models/<folder>/.
 *
 * Fields
 *   model     (required) Display name, e.g. "Qwen3-Coder 30B A3B"
 *   folder    (required) Folder name inside models/ holding the built app
 *                        (must contain index.html)
 *   duration  (required) How long the model took, e.g. "45m", "1h 12m 30s"
 *   date      (optional) "YYYY-MM-DD"
 *   status    (optional) "works" | "partial" | "broken"
 *   notes     (optional) Short free-text observations
 *   details   (optional) Any extra key/value pairs, shown as labels on the card,
 *                        e.g. { Quantization: "Q4_K_M", Runner: "Ollama" }
 *   screenshot(optional) Image path used as the card thumbnail instead of a
 *                        live preview, e.g. "models/qwen3-coder/screenshot.png"
 *
 * Template (copy, uncomment, fill in):
 *
 *   {
 *     model: "Qwen3-Coder 30B A3B",
 *     folder: "qwen3-coder-30b",
 *     duration: "1h 24m",
 *     date: "2026-12-06",
 *     status: "works",
 *     notes: "Implemented all pages; drag-and-drop layout is a bit buggy.",
 *     details: {
 *       Quantization: "Q4_K_M",
 *       Runner: "LM Studio",
 *       Agent: "Cline",
 *       Hardware: "M3 Max 64GB",
 *     },
 *   },
 */

window.RESULTS = [
  {
    model: "qwen4",
    folder: "qwen4",
    duration: "35m 7s",
    date: "2026-12-09",
    details: {
      Task: "Apex Rush Mini",
      Speed: "88.1 tok/s",
    },
  },
  {
    model: "Claude Opus 5.5",
    folder: "claude-opus-5-5",
    duration: "9m",
    date: "2026-12-09",
    details: {
      Task: "Apex Rush Mini",
    },
  },
];
