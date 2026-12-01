// Animationen der Website (gleiche Datei bei ClipCards und Stundo). Siehe motion.css.
(() => {
  const root = document.documentElement;
  root.classList.add("motion", "m-ok");
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const fine = matchMedia("(hover: hover) and (pointer: fine)").matches;
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const ms = (n) => Math.round(n) + "ms";
  const clamp = (v, a = -1, b = 1) => Math.max(a, Math.min(b, v));

  // Text in einzelne Wörter (oder Zeichen) zerlegen, die aus einer Maske nach oben gleiten
  function split(el, start, step, chars = false) {
    el.setAttribute("aria-label", el.textContent.replace(/\s+/g, " ").trim());
    let k = 0;
    const walk = (node) => {
      for (const n of [...node.childNodes]) {
        if (n.nodeType === 1) { walk(n); continue; }
        if (n.nodeType !== 3) continue;
        const frag = document.createDocumentFragment();
        for (const part of n.textContent.split(chars ? /(\s)|/ : /(\s+)/)) {
          if (!part) continue;
          if (/^\s+$/.test(part)) { frag.append(part); continue; }
          const w = document.createElement("span");
          w.className = "mw";
          w.setAttribute("aria-hidden", "true");
          const inner = document.createElement("span");
          inner.textContent = part;
          inner.style.setProperty("--d", ms(start + step * k++));
          w.append(inner);
          frag.append(w);
        }
        n.replaceWith(frag);
      }
    };
    walk(el);
    return start + step * k;
  }
  // SVG-Symbole zeichnen sich Strich für Strich
  function drawable(svg, delay) {
    svg.classList.add("m-draw");
    for (const s of svg.children) if (/^(path|circle|rect|line|polyline|polygon|ellipse)$/.test(s.tagName)) s.setAttribute("pathLength", "1");
    if (delay != null) svg.style.setProperty("--sd", ms(delay));
  }

  // ---------- Hintergrund ----------
  const bg = document.createElement("div");
  bg.className = "m-bg";
  bg.setAttribute("aria-hidden", "true");
  document.body.prepend(bg);

  // ---------- Hero ----------
  let t = 0;
  const heroText = $(".hero > div:first-child");
  if (heroText) for (const el of heroText.children) {
    if (el.tagName === "H1") {
      t = split(el, t, 75) + 40;
      const em = $("em", el);
      if (em) {
        em.classList.add("m-em");
        em.insertAdjacentHTML("beforeend", '<svg class="m-swoosh" viewBox="0 0 300 16" preserveAspectRatio="none" aria-hidden="true"><path pathLength="1" d="M3 11 C 50 4, 120 2, 190 6 S 270 13, 297 5"/></svg>');
        $(".m-swoosh path", em).style.setProperty("--d", ms(t + 150));
      }
      t += 80;
      continue;
    }
    el.dataset.h = "";
    el.style.setProperty("--d", ms(t));
    $$("svg", el).forEach((svg, i) => drawable(svg, t + 300 + i * 120));
    t += 90;
  }
  $$(".deck > *, .scene > *:not(.notif)").forEach((el, i) => { el.dataset.hv = ""; el.style.setProperty("--d", ms(260 + i * 170)); });
  $$(".page .entry, .page .test").forEach((el, i) => el.style.setProperty("--d", ms(700 + i * 90)));
  $$(".page .tag").forEach((el, i) => el.style.setProperty("--d", ms(1000 + i * 90)));

  const go = () => requestAnimationFrame(() => requestAnimationFrame(() => {
    root.classList.add("hero-in");
    setTimeout(() => root.classList.add("hero-done"), 2600);
  }));
  Promise.race([document.fonts?.ready, new Promise((r) => setTimeout(r, 500))]).then(go, go);

  // ClipCards: Die Beispielkarte dreht sich einmal von selbst um, damit man sieht, dass sie klickbar ist
  const demo = $("#demo");
  if (demo && !reduce) {
    let touched = false;
    demo.addEventListener("click", () => (touched = true));
    setTimeout(() => {
      if (touched) return;
      demo.classList.add("show");
      setTimeout(() => !touched && demo.classList.remove("show"), 2200);
    }, 2800);
  }

  // ClipCards: Platzhalter im Link-Feld tippt Beispiele
  const input = $(".try input");
  if (input && !reduce) {
    const texts = [input.placeholder, "z. B. youtube.com/watch?v=aircAruvnKk", "oder youtu.be/… – auch Shorts"];
    let ti = 0, ci = texts[0].length, del = true;
    const tick = () => {
      if (document.activeElement === input || input.value) return setTimeout(tick, 1200);
      const full = texts[ti];
      if (del) { ci--; if (ci <= 0) { del = false; ti = (ti + 1) % texts.length; } }
      else { ci++; if (ci >= texts[ti].length) { del = true; input.placeholder = texts[ti]; return setTimeout(tick, 2600); } }
      input.placeholder = (del ? full : texts[ti]).slice(0, Math.max(ci, 0)) || " ";
      setTimeout(tick, del ? 28 : 55);
    };
    setTimeout(tick, 4200);
  }

  // ---------- Abschnitte vorbereiten ----------
  $$(".head h2, .dl h2").forEach((h) => split(h, 80, 55));
  $$(".moment time").forEach((el) => split(el, 120, 45, true));
  $$(".tile .ic svg").forEach((svg) => drawable(svg));

  // ---------- Beim Scrollen einblenden ----------
  const revealSel = [".m-stats > div", ".head", ".bento > .tile", ".day > .moment", ".steps > .step", ".faq > details", ".dl", ".plats > div"];
  const io = new IntersectionObserver((entries) => {
    const now = entries.filter((e) => e.isIntersecting).map((e) => e.target);
    // Was gleichzeitig ins Bild kommt, erscheint kurz nacheinander (links oben zuerst)
    now.sort((a, b) => { const ra = a.getBoundingClientRect(), rb = b.getBoundingClientRect(); return ra.top - rb.top || ra.left - rb.left; });
    let i = 0;
    for (const el of now) {
      if (el.hasAttribute("data-r")) el.style.setProperty("--d", ms(Math.min(i++, 6) * 90));
      el.classList.add("m-in");
      io.unobserve(el);
    }
  }, { rootMargin: "0px 0px -8% 0px", threshold: 0 });
  $$(revealSel.join(",")).forEach((el) => { el.dataset.r = ""; io.observe(el); });
  $$(".steps, .m-stats").forEach((el) => io.observe(el));

  // Stundo: Beim Umschalten iPhone / Laptop die Schritte neu einblenden
  $$(".seg button").forEach((b) => b.addEventListener("click", () => requestAnimationFrame(() => {
    $$(".steps:not([hidden]) > .step").forEach((s, i) => {
      s.style.transition = "none";
      s.classList.remove("m-in");
      void s.offsetWidth;
      s.style.transition = "";
      s.style.setProperty("--d", ms(i * 80));
      s.classList.add("m-in");
      io.unobserve(s);
    });
  })));

  // ---------- Zahlen zählen (data-count-from, optional data-count-delay) ----------
  if (!reduce) {
    const cio = new IntersectionObserver((entries) => entries.forEach((e) => {
      if (!e.isIntersecting) return;
      cio.unobserve(e.target);
      const el = e.target, from = +el.dataset.countFrom, to = +el.dataset.countTo, dur = 1500;
      setTimeout(() => {
        const t0 = performance.now();
        const step = (now) => {
          const p = Math.min(1, (now - t0) / dur);
          el.textContent = Math.round(from + (to - from) * (1 - Math.pow(1 - p, 3)));
          if (p < 1) requestAnimationFrame(step);
        };
        requestAnimationFrame(step);
      }, +el.dataset.countDelay || 0);
    }));
    $$("[data-count-from]").forEach((el) => { el.dataset.countTo = el.textContent.trim(); el.textContent = el.dataset.countFrom; cio.observe(el); });
  }

  // ---------- Navigation, Fortschritt, Scroll-Effekte ----------
  const nav = $(".nav");
  const bar = document.createElement("div");
  bar.className = "m-progress";
  bar.setAttribute("aria-hidden", "true");
  document.body.prepend(bar);

  const linkBox = $(".nav .links");
  const links = $$('.nav .links a[href^="#"]');
  const sections = links.map((a) => document.getElementById(a.getAttribute("href").slice(1))).filter(Boolean)
    .sort((a, b) => (a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1));
  let ind = null, active = null;
  if (linkBox && links.length) {
    ind = document.createElement("span");
    ind.className = "m-ind";
    ind.setAttribute("aria-hidden", "true");
    linkBox.prepend(ind);
  }
  const placeInd = () => {
    if (!ind) return;
    if (!active || !linkBox.offsetParent) { ind.classList.remove("on"); return; }
    const a = active.getBoundingClientRect(), p = linkBox.getBoundingClientRect();
    ind.style.setProperty("--x", a.left - p.left + "px");
    ind.style.setProperty("--y", a.top - p.top + "px");
    ind.style.setProperty("--w", a.width + "px");
    ind.style.setProperty("--h", a.height + "px");
    ind.classList.add("on");
  };

  const hero = $(".hero");
  let ticking = false;
  const onScroll = () => {
    ticking = false;
    const y = scrollY, max = document.documentElement.scrollHeight - innerHeight;
    bar.style.setProperty("--p", max > 0 ? Math.min(1, y / max) : 0);
    nav?.classList.toggle("scrolled", y > 24);
    if (!reduce && hero) root.style.setProperty("--hs", clamp(y / (hero.offsetHeight || 1), 0, 1).toFixed(3));
    let cur = null;
    for (const s of sections) if (s.getBoundingClientRect().top < innerHeight * 0.4) cur = s;
    if (sections.length && y >= max - 2) cur = sections[sections.length - 1];
    const link = cur ? links.find((a) => a.getAttribute("href") === "#" + cur.id) : null;
    if (link !== active) {
      active?.classList.remove("active");
      active = link;
      active?.classList.add("active");
      placeInd();
    }
  };
  addEventListener("scroll", () => { if (!ticking) { ticking = true; requestAnimationFrame(onScroll); } }, { passive: true });
  addEventListener("resize", () => { onScroll(); placeInd(); });
  onScroll();

  // ---------- Seitenwechsel innerhalb der Website weich ausblenden ----------
  if (!reduce) {
    document.addEventListener("click", (e) => {
      const a = e.target.closest?.("a[href]");
      if (!a || e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || a.target === "_blank" || a.hasAttribute("download")) return;
      const u = new URL(a.href, location.href);
      if (u.origin !== location.origin || (u.pathname === location.pathname && u.search === location.search)) return;
      e.preventDefault();
      root.classList.add("m-leave");
      setTimeout(() => (location.href = u.href), 260);
    });
    addEventListener("pageshow", () => root.classList.remove("m-leave"));
  }

  // ---------- Klick-Welle auf Buttons ----------
  if (!reduce) document.addEventListener("pointerdown", (e) => {
    const b = e.target.closest?.(".btn, .pill, .try button");
    if (!b) return;
    const r = b.getBoundingClientRect(), size = Math.max(r.width, r.height) * 2.2;
    const s = document.createElement("span");
    s.className = "m-ripple";
    s.style.cssText = `width:${size}px;height:${size}px;left:${e.clientX - r.left}px;top:${e.clientY - r.top}px`;
    b.append(s);
    s.addEventListener("animationend", () => s.remove());
  });

  if (reduce || !fine) return;

  // ---------- Maus-Effekte (nur Desktop) ----------
  // Bühne neigt sich zur Maus, Hintergrundlicht folgt
  const vis = $(".deck, .scene");
  if (hero) {
    hero.addEventListener("pointermove", (e) => {
      bg.style.setProperty("--gx", e.clientX + "px");
      bg.style.setProperty("--gy", e.clientY + scrollY + "px");
      if (!vis) return;
      const r = vis.getBoundingClientRect();
      vis.style.setProperty("--ry", (clamp((e.clientX - (r.left + r.width / 2)) / r.width) * 7).toFixed(2) + "deg");
      vis.style.setProperty("--rx", (clamp((e.clientY - (r.top + r.height / 2)) / r.height) * -5).toFixed(2) + "deg");
    });
    hero.addEventListener("pointerleave", () => {
      vis?.style.setProperty("--ry", "0deg");
      vis?.style.setProperty("--rx", "0deg");
      bg.style.removeProperty("--gx");
      bg.style.removeProperty("--gy");
    });
  }

  // Kacheln: Licht, Rand und Neigung folgen der Maus; dunkle Box: Schimmer folgt
  let lastCard = null;
  document.addEventListener("pointermove", (e) => {
    const card = e.target.closest?.(".tile, .moment");
    if (lastCard && lastCard !== card) { lastCard.style.setProperty("--trx", "0deg"); lastCard.style.setProperty("--try", "0deg"); }
    lastCard = card;
    if (card) {
      const r = card.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
      card.style.setProperty("--mx", x + "px");
      card.style.setProperty("--my", y + "px");
      card.style.setProperty("--try", ((x / r.width - 0.5) * 5).toFixed(2) + "deg");
      card.style.setProperty("--trx", ((0.5 - y / r.height) * 5).toFixed(2) + "deg");
    }
    const dl = e.target.closest?.(".dl");
    if (dl) {
      const r = dl.getBoundingClientRect();
      dl.style.setProperty("--gx", e.clientX - r.left + "px");
      dl.style.setProperty("--gy", e.clientY - r.top + "px");
    }
  }, { passive: true });

  // Magnetische Haupt-Buttons
  $$(".pill, .btn.dark, .btn.blue, .btn.light, .try button").forEach((b) => {
    b.addEventListener("pointermove", (e) => {
      const r = b.getBoundingClientRect();
      b.style.translate = `${((e.clientX - r.left) / r.width - 0.5) * 10}px ${((e.clientY - r.top) / r.height - 0.5) * 8}px`;
    });
    b.addEventListener("pointerleave", () => (b.style.translate = ""));
  });
})();
