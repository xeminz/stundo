// Präzise Motion & Desktop-Shortcuts für Stundo.
// Greift nicht in die App-Logik in app.js ein: beobachtet nur #view und nav.tabs.
(() => {
  const root = document.documentElement;
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const desktopMQ = matchMedia("(min-width: 900px)");
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];

  setTimeout(() => root.classList.remove("m-boot"), 900);

  // Desktop-Tastaturkürzel: 1 = Heute, 2 = HÜs, 3 = Tests, 4 = Stundenplan
  const tabOrder = ["heute", "hue", "tests", "plan"];
  document.addEventListener("keydown", (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    const tag = e.target?.tagName;
    if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || e.target?.isContentEditable) return;
    if ($("dialog[open]")) return;
    const idx = Number(e.key) - 1;
    if (idx >= 0 && idx < tabOrder.length) {
      const btn = $(`nav.tabs button[data-tab="${tabOrder[idx]}"]`);
      if (btn) btn.click();
    }
  });

  if (reduce) return;

  // 1. Gestaffelter, knapper Einstieg bei echtem Ansichts-Wechsel
  const view = $("#view");
  const ITEMS = [".card", ".section-head", "#view > .list > *", ".test", ".lesson", ".daypick button", ".week .col", ".empty"].join(",");
  const sig = () => [
    $("#title")?.textContent || "",
    ...$$("h2, .empty", view).slice(0, 3).map((e) => e.textContent),
    ...$$("[aria-pressed='true']", view).slice(0, 2).map((e) => e.textContent),
  ].join("|");

  let lastSig = null;
  let queued = false;

  const restart = (el, cls, ms) => {
    el.classList.remove(cls);
    void el.offsetWidth;
    el.classList.add(cls);
    clearTimeout(el._mt?.[cls]);
    (el._mt ||= {})[cls] = setTimeout(() => el.classList.remove(cls), ms);
  };

  const enter = () => {
    queued = false;
    const s = sig();
    if (s === lastSig) return;
    lastSig = s;
    const seen = new Set();
    let i = 0;
    for (const el of $$(ITEMS, view)) {
      if (seen.has(el) || el.offsetParent === null) continue;
      seen.add(el);
      if (el.getBoundingClientRect().top > innerHeight + 120) continue;
      el.style.setProperty("--mi", `${Math.min(i++, 10) * 28}ms`);
      restart(el, "m-st-in", 750);
    }
    $$(".progress i", view).forEach((el, k) => {
      el.style.setProperty("--mi", `${140 + k * 50}ms`);
      restart(el, "m-grow", 900);
    });
  };

  if (view) {
    new MutationObserver(() => {
      if (!queued) {
        queued = true;
        requestAnimationFrame(enter);
      }
    }).observe(view, { childList: true, subtree: true });
    requestAnimationFrame(enter);
  }

  // 2. Gleitender Tab-Indikator (horizontal am Handy, vertikal in der Desktop-Seitenleiste)
  const bar = $("nav.tabs .inner");
  if (bar) {
    const ind = document.createElement("span");
    ind.className = "m-tabind";
    ind.setAttribute("aria-hidden", "true");
    bar.append(ind);

    const place = () => {
      const on = $$("button", bar).find((b) => b.getAttribute("aria-selected") === "true");
      ind.classList.toggle("on", !!on);
      if (!on) return;
      const r = on.getBoundingClientRect();
      const p = bar.getBoundingClientRect();
      if (desktopMQ.matches) {
        ind.style.setProperty("--th", `${r.height}px`);
        ind.style.setProperty("--ty", `${r.top - p.top}px`);
      } else {
        ind.style.setProperty("--tw", `${r.width}px`);
        ind.style.setProperty("--tx", `${r.left - p.left}px`);
      }
    };
    new MutationObserver(place).observe(bar, { attributes: true, subtree: true, attributeFilter: ["aria-selected"] });
    addEventListener("resize", place);
    desktopMQ.addEventListener("change", place);
    requestAnimationFrame(place);
  }

  // 3. Federndes Einrasten beim Abhaken (ohne bunten Funkenregen)
  document.addEventListener("click", (e) => {
    const t = e.target.closest?.(".tick");
    if (!t) return;
    const attr = [...t.attributes].find((a) => a.name.startsWith("data-"));
    setTimeout(() => {
      const now = (attr && $(`[${attr.name}="${CSS.escape(attr.value)}"]`)) || t;
      const item = now.closest(".item");
      if (!item?.classList.contains("done")) return;
      restart(item, "m-ticked", 450);
    }, 25);
  }, true);
})();
