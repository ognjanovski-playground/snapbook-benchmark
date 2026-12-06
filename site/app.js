(function () {
  "use strict";

  var RESULTS = Array.isArray(window.RESULTS) ? window.RESULTS : [];
  var THUMB_W = 1280; // virtual viewport width for live thumbnails
  var THUMB_H = 800;

  var STATUS = {
    works: { label: "Works", cls: "is-ok" },
    partial: { label: "Partial", cls: "is-warn" },
    broken: { label: "Broken", cls: "is-bad" },
  };

  var $ = function (id) { return document.getElementById(id); };
  var els = {
    summary: $("summary"),
    toolbar: $("toolbar"),
    filters: $("filters"),
    sort: $("sort"),
    results: $("results"),
    empty: $("empty"),
    dialog: $("preview"),
    dialogTitle: $("preview-title"),
    dialogOpen: $("preview-open"),
    dialogClose: $("preview-close"),
    dialogFrame: $("preview-frame"),
  };

  var state = { sort: "fastest", status: "all" };

  // ---------- helpers ----------

  function esc(value) {
    return String(value == null ? "" : value).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }

  // "1h 12m 30s" -> 4350. A bare number is read as minutes.
  function toSeconds(duration) {
    if (typeof duration === "number") return duration * 60;
    var total = 0, found = false, m;
    var re = /(\d+(?:\.\d+)?)\s*(h|hr|hrs|hours?|m|min|mins|minutes?|s|sec|secs|seconds?)\b/gi;
    while ((m = re.exec(String(duration || "")))) {
      found = true;
      var n = parseFloat(m[1]), unit = m[2][0].toLowerCase();
      total += unit === "h" ? n * 3600 : unit === "m" ? n * 60 : n;
    }
    return found ? total : Infinity;
  }

  function formatDuration(sec) {
    if (!isFinite(sec)) return "—";
    var h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60), s = Math.round(sec % 60);
    if (h) return h + "h " + (m ? m + "m" : "");
    if (m) return m + "m" + (s ? " " + s + "s" : "");
    return s + "s";
  }

  function formatDate(iso) {
    if (!iso) return "";
    var d = new Date(iso + "T00:00:00");
    return isNaN(d) ? String(iso) : d.toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" });
  }

  function appUrl(r) {
    return "models/" + String(r.folder).split("/").map(encodeURIComponent).join("/") + "/index.html";
  }

  // ---------- data ----------

  var items = RESULTS
    .filter(function (r) { return r && r.model && r.folder; })
    .map(function (r, i) {
      return Object.assign({}, r, {
        _index: i,
        _seconds: toSeconds(r.duration),
        _status: STATUS[String(r.status || "").toLowerCase()] ? String(r.status).toLowerCase() : null,
      });
    });

  var timed = items.filter(function (r) { return isFinite(r._seconds); });
  var fastest = timed.length ? Math.min.apply(null, timed.map(function (r) { return r._seconds; })) : null;
  var slowest = timed.length ? Math.max.apply(null, timed.map(function (r) { return r._seconds; })) : null;

  function sorted(list) {
    var copy = list.slice();
    var by = {
      fastest: function (a, b) { return a._seconds - b._seconds; },
      slowest: function (a, b) { return (isFinite(b._seconds) ? b._seconds : -1) - (isFinite(a._seconds) ? a._seconds : -1); },
      newest: function (a, b) { return String(b.date || "").localeCompare(String(a.date || "")); },
      name: function (a, b) { return String(a.model).localeCompare(String(b.model)); },
      listed: function (a, b) { return a._index - b._index; },
    }[state.sort];
    return copy.sort(function (a, b) { return by(a, b) || a._index - b._index; });
  }

  // ---------- render ----------

  function renderSummary() {
    if (!items.length) { els.summary.hidden = true; return; }
    var working = items.filter(function (r) { return r._status === "works"; }).length;
    var stats = [
      ["Models tested", items.length],
      ["Fastest", fastest != null ? formatDuration(fastest) : "—"],
      ["Slowest", slowest != null ? formatDuration(slowest) : "—"],
      ["Working builds", working + " / " + items.length],
    ];
    els.summary.innerHTML = stats.map(function (s) {
      return '<div><dt>' + esc(s[0]) + '</dt><dd>' + esc(s[1]) + '</dd></div>';
    }).join("");
  }

  function renderFilters() {
    var counts = { all: items.length };
    items.forEach(function (r) { if (r._status) counts[r._status] = (counts[r._status] || 0) + 1; });
    var keys = ["all"].concat(Object.keys(STATUS).filter(function (k) { return counts[k]; }));
    if (keys.length < 3) { els.filters.innerHTML = ""; return; } // nothing useful to filter
    els.filters.innerHTML = keys.map(function (k) {
      var label = k === "all" ? "All" : STATUS[k].label;
      return '<button type="button" class="chip-btn" data-status="' + k + '" aria-pressed="' + (state.status === k) + '">' +
        esc(label) + ' <span class="count">' + counts[k] + '</span></button>';
    }).join("");
  }

  function thumbHtml(r) {
    if (r.screenshot) {
      return '<img src="' + esc(r.screenshot) + '" alt="Screenshot of ' + esc(r.model) + '\'s Snapbook build" loading="lazy">';
    }
    return '<iframe src="' + esc(appUrl(r)) + '" loading="lazy" tabindex="-1" aria-hidden="true" title="" ' +
      'style="width:' + THUMB_W + 'px;height:' + THUMB_H + 'px"></iframe>';
  }

  function cardHtml(r) {
    var st = r._status ? STATUS[r._status] : null;
    var isFastest = fastest != null && r._seconds === fastest && timed.length > 1;
    var details = r.details && typeof r.details === "object" ? Object.keys(r.details).filter(function (k) {
      return r.details[k] != null && r.details[k] !== "";
    }) : [];

    return '' +
      '<article class="card" data-index="' + r._index + '">' +
        '<button type="button" class="thumb" data-action="preview" aria-label="Preview ' + esc(r.model) + '\'s app">' +
          '<div class="thumb-inner">' + thumbHtml(r) + '</div>' +
          '<span class="thumb-missing" hidden><span>Build not found in <code>models/' + esc(r.folder) + '/</code></span></span>' +
          '<span class="thumb-hint">Preview</span>' +
        '</button>' +
        '<div class="card-body">' +
          '<div class="card-head">' +
            '<h2>' + esc(r.model) + '</h2>' +
            (st ? '<span class="badge ' + st.cls + '">' + st.label + '</span>' : '') +
          '</div>' +
          '<div class="metric">' +
            '<span class="metric-value">' + esc(r.duration || "—") + '</span>' +
            '<span class="metric-label">to implement' + (isFastest ? ' · <span class="fastest">fastest</span>' : '') + '</span>' +
          '</div>' +
          (r.notes ? '<p class="notes">' + esc(r.notes) + '</p>' : '') +
          (details.length ? '<dl class="details">' + details.map(function (k) {
            return '<div><dt>' + esc(k) + '</dt><dd>' + esc(r.details[k]) + '</dd></div>';
          }).join("") + '</dl>' : '') +
          '<div class="card-foot">' +
            (r.date ? '<time datetime="' + esc(r.date) + '">' + esc(formatDate(r.date)) + '</time>' : '<span></span>') +
            '<div class="actions">' +
              '<button type="button" class="btn" data-action="preview">Preview</button>' +
              '<a class="btn btn-primary" href="' + esc(appUrl(r)) + '" target="_blank" rel="noopener">Open app ↗</a>' +
            '</div>' +
          '</div>' +
        '</div>' +
      '</article>';
  }

  function render() {
    var hasItems = items.length > 0;
    els.empty.hidden = hasItems;
    els.toolbar.hidden = !hasItems;
    renderSummary();
    renderFilters();

    var visible = sorted(items).filter(function (r) {
      return state.status === "all" || r._status === state.status;
    });
    els.results.innerHTML = visible.map(cardHtml).join("");
    els.results.querySelectorAll(".card").forEach(setupCard);
  }

  // ---------- card behaviour ----------

  var resizeObserver = "ResizeObserver" in window ? new ResizeObserver(function (entries) {
    entries.forEach(function (e) {
      e.target.style.setProperty("--scale", (e.contentRect.width / THUMB_W).toFixed(4));
    });
  }) : null;

  var buildCheck = {}; // folder -> Promise<boolean|null>
  function checkBuild(r) {
    if (!(r.folder in buildCheck)) {
      buildCheck[r.folder] = location.protocol === "file:"
        ? Promise.resolve(null) // can't check from file://, assume fine
        : fetch(appUrl(r), { method: "HEAD", cache: "no-store" })
            .then(function (res) { return res.ok; })
            .catch(function () { return null; });
    }
    return buildCheck[r.folder];
  }

  function setupCard(card) {
    var r = items[Number(card.dataset.index)];
    var inner = card.querySelector(".thumb-inner");
    if (resizeObserver && !r.screenshot) resizeObserver.observe(inner);
    if (r.screenshot) inner.classList.add("is-image");

    checkBuild(r).then(function (ok) {
      if (ok === false) {
        card.classList.add("is-missing");
        inner.innerHTML = "";
        card.querySelector(".thumb-missing").hidden = false;
      }
    });
  }

  // ---------- preview dialog ----------

  function openPreview(r) {
    var url = appUrl(r);
    els.dialogTitle.textContent = r.model;
    els.dialogOpen.href = url;
    els.dialogFrame.src = url;
    setWidth("100%");
    if (typeof els.dialog.showModal === "function") els.dialog.showModal();
    else window.open(url, "_blank", "noopener");
  }

  function closePreview() {
    els.dialog.close();
  }

  function setWidth(w) {
    els.dialogFrame.style.width = w;
    els.dialog.querySelectorAll("[data-width]").forEach(function (b) {
      b.setAttribute("aria-pressed", String(b.dataset.width === w));
    });
  }

  els.dialog.addEventListener("close", function () { els.dialogFrame.src = "about:blank"; });
  els.dialogClose.addEventListener("click", closePreview);
  els.dialog.addEventListener("click", function (e) {
    if (e.target === els.dialog) closePreview(); // backdrop click
    var wb = e.target.closest("[data-width]");
    if (wb) setWidth(wb.dataset.width);
  });

  // ---------- events ----------

  els.results.addEventListener("click", function (e) {
    var btn = e.target.closest('[data-action="preview"]');
    if (!btn) return;
    var card = btn.closest(".card");
    if (card.classList.contains("is-missing")) return;
    openPreview(items[Number(card.dataset.index)]);
  });

  els.filters.addEventListener("click", function (e) {
    var b = e.target.closest("[data-status]");
    if (!b) return;
    state.status = b.dataset.status;
    render();
  });

  els.sort.addEventListener("change", function () {
    state.sort = els.sort.value;
    render();
  });

  render();
})();
