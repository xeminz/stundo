// Animationen in der App (gleiche Datei bei ClipCards und Stundo). Siehe motion.css.
// Greift nicht in die App-Logik ein: beobachtet nur, was neu gezeichnet wird, und animiert es.
(() => {
  const root = document.documentElement;
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const isCC = root.classList.contains("m-cc");
  setTimeout(() => root.classList.remove("m-boot"), 1500);
  if (reduce) return;

  // Was beim Wechsel der Ansicht gestaffelt hereinkommt
  const CFG = isCC ? {
    items: [".hello", ".stat", ".act", ".sec-title", ".tiles > .tile", ".exam-banner", ".hard-link", ".folder-head", ".video-head", ".summary", ".tabs",
      ".grid > .mini-wrap", ".grid > .add-card", ".practice-head", ".qcard", ".opt", ".done", ".review li", ".empty .fan i", ".empty h2", ".empty p"],
    bars: [".stat .meter span", ".exam .meter span"],
    pops: [".week i.on"],
    numbers: [".stat .big-n", ".exam-count b"],
    tabs: ".tabbar", tabOn: (b) => b.classList.contains("on"),
  } : {
    items: [".card", ".section-head", "#view > .list > *", ".card .list > *", ".test", ".lesson", ".daypick button", ".week .col", ".empty"],
    bars: [".progress i"],
    pops: [".count"],
    numbers: [".count b"],
    tabs: "nav.tabs .inner", tabOn: (b) => b.getAttribute("aria-selected") === "true",
  };

  // ---------- Neuer Inhalt in #view ----------
  const view = $("#view");
  // „Fingerabdruck“ der Ansicht: Nur wenn er sich ändert (anderer Tab, neue Frage …), wird animiert.
  // So flackert nichts, wenn die App im Hintergrund dieselbe Ansicht neu zeichnet.
  const sig = () => [
    document.body.dataset.view || "", $("#title")?.textContent || "",
    ...$$("h1, h2, h3, .q", view).slice(0, 4).map((e) => e.textContent),
    ...$$(".on, [aria-pressed='true'], [aria-selected='true']", view).slice(0, 4).map((e) => e.textContent),
  ].join("|");
  let lastSig = null, queued = false;
  const enter = () => {
    queued = false;
    const s = sig();
    if (s === lastSig) return;
    lastSig = s;
    const seen = new Set();
    let i = 0;
    for (const el of $$(CFG.items.join(","), view)) {
      if (seen.has(el) || el.offsetParent === null) continue;
      seen.add(el);
      const r = el.getBoundingClientRect();
      if (r.top > innerHeight + 200) continue; // was weit unten liegt, erscheint einfach
      el.style.setProperty("--mi", Math.min(i++, 14) * 45 + "ms");
      restart(el, "m-st-in", 1400);
    }
    $$(CFG.bars.join(","), view).forEach((el, k) => { el.style.setProperty("--mi", 250 + k * 70 + "ms"); restart(el, "m-grow", 1800); });
    $$(CFG.pops.join(","), view).forEach((el, k) => { el.style.setProperty("--mi", 200 + k * 50 + "ms"); restart(el, "m-popin", 1500); });
    $$(CFG.numbers.join(","), view).forEach(countUp);
  };
  function restart(el, cls, ms) {
    el.classList.remove(cls);
    void el.offsetWidth;
    el.classList.add(cls);
    clearTimeout(el._mt?.[cls]);
    (el._mt ||= {})[cls] = setTimeout(() => el.classList.remove(cls), ms);
  }
  function countUp(el) {
    const to = el.textContent.trim();
    if (!/^\d{1,5}$/.test(to) || +to < 2) return;
    const end = +to, t0 = performance.now(), dur = Math.min(1100, 500 + end * 20);
    const step = (now) => {
      if (!el.isConnected) return;
      const p = Math.min(1, (now - t0) / dur);
      el.textContent = Math.round(end * (1 - Math.pow(1 - p, 3)));
      if (p < 1) requestAnimationFrame(step); else el.textContent = to;
    };
    el.textContent = "0";
    requestAnimationFrame(step);
  }
  if (view) {
    new MutationObserver(() => { if (!queued) { queued = true; requestAnimationFrame(enter); } }).observe(view, { childList: true, subtree: true });
    requestAnimationFrame(enter);
  }

  // ---------- Tabs unten: gleitende Markierung, Symbol hüpft ----------
  const bar = $(CFG.tabs);
  if (bar) {
    const ind = document.createElement("span");
    ind.className = "m-tabind";
    ind.setAttribute("aria-hidden", "true");
    bar.append(ind);
    let last = null;
    const place = () => {
      const btns = $$("button", bar);
      const on = btns.find(CFG.tabOn);
      ind.classList.toggle("on", !!on);
      if (!on) { last = null; return; }
      const r = on.getBoundingClientRect(), p = bar.getBoundingClientRect();
      ind.style.setProperty("--tw", r.width + "px");
      ind.style.setProperty("--tx", r.left - p.left + "px");
      if (last && last !== on) restart(on, "m-hop", 600);
      last = on;
    };
    new MutationObserver(place).observe(bar, { attributes: true, subtree: true, attributeFilter: ["class", "aria-selected"] });
    addEventListener("resize", place);
    requestAnimationFrame(place);
  }

  // ---------- Klick-Welle ----------
  const RIPPLE = isCC ? ".go, .chip, .act, .grade button, .tab, .mode, .opt:not(:disabled), .tabbar button, .demo-btn, .exam-set" : ".btn, .chip, nav.tabs button, .daypick button";
  document.addEventListener("pointerdown", (e) => {
    const b = e.target.closest?.(RIPPLE);
    if (!b || b.disabled || b.tagName === "SELECT") return;
    if (getComputedStyle(b).position === "static") b.style.position = "relative";
    const r = b.getBoundingClientRect(), size = Math.max(r.width, r.height) * 2.4;
    const wrap = document.createElement("m-rip");
    const dot = document.createElement("m-dot");
    dot.style.cssText = `width:${size}px;height:${size}px;left:${e.clientX - r.left}px;top:${e.clientY - r.top}px`;
    wrap.append(dot);
    b.append(wrap);
    dot.addEventListener("animationend", () => wrap.remove());
  });

  // ---------- Stundo: Häkchen setzen mit kleinem Funkenregen ----------
  if (!isCC) {
    document.addEventListener("click", (e) => {
      const t = e.target.closest?.(".tick");
      if (!t) return;
      const attr = [...t.attributes].find((a) => a.name.startsWith("data-"));
      const { left, top, width, height } = t.getBoundingClientRect();
      const x = left + width / 2, y = top + height / 2;
      // Die App zeichnet die Liste danach evtl. neu: das Häkchen im neuen Bild suchen
      setTimeout(() => {
        const now = (attr && $(`[${attr.name}="${CSS.escape(attr.value)}"]`)) || t;
        const item = now.closest(".item");
        if (!item?.classList.contains("done")) return;
        restart(item, "m-ticked", 700);
        spark(x, y);
      }, 30);
    }, true);
  }
  function spark(x, y) {
    const colors = ["var(--ok)", "var(--accent)", "var(--warn)", "var(--ok)"];
    for (let k = 0; k < 10; k++) {
      const a = (Math.PI * 2 * k) / 10 + Math.random() * 0.4, d = 22 + Math.random() * 18;
      const s = document.createElement("span");
      s.className = "m-spark";
      s.style.cssText = `left:${x}px;top:${y}px;--c:${colors[k % colors.length]};--bx:${Math.cos(a) * d}px;--by:${Math.sin(a) * d}px`;
      document.body.append(s);
      s.addEventListener("animationend", () => s.remove());
    }
  }
})();
