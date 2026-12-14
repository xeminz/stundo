/* Startseite von Stundo: Einblenden beim Scrollen, Funktions-Telefon, Mitteilung, Geräte-Umschalter.
   Ohne dieses Skript ist die Seite vollständig sichtbar und lesbar. */
(() => {
  window.__stundo = true;
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const root = document.documentElement;
  const reduce = matchMedia("(prefers-reduced-motion: reduce)");
  const hasIO = "IntersectionObserver" in window;

  // Einstieg im Hero (zwei Frames warten, damit die Ausgangswerte gezeichnet sind)
  requestAnimationFrame(() => requestAnimationFrame(() => root.classList.add("ready")));

  // Leiste: Hintergrund erst nach ein paar Pixeln Scroll
  const nav = $("#nav");
  let ticking = false;
  const onScroll = () => {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(() => {
      ticking = false;
      nav.classList.toggle("scrolled", scrollY > 8);
    });
  };
  addEventListener("scroll", onScroll, { passive: true });
  nav.classList.toggle("scrolled", scrollY > 8);

  // Einblenden beim Scrollen: einmalig, gestaffelt (max. 6 Elemente, 80 ms Abstand)
  const items = $$("[data-r]");
  if (!hasIO) items.forEach((el) => el.classList.add("in"));
  else {
    const io = new IntersectionObserver((entries) => {
      let i = 0;
      for (const e of entries) {
        if (!e.isIntersecting) continue;
        if (!e.target.style.getPropertyValue("--d")) e.target.style.setProperty("--d", Math.min(i++, 5) * 80 + "ms");
        e.target.classList.add("in");
        io.unobserve(e.target);
      }
    }, { threshold: 0.15, rootMargin: "0px 0px -6% 0px" });
    items.forEach((el) => io.observe(el));
  }

  // Funktionen: das Telefon rechts wechselt mit dem Text (Crossfade)
  const stick = $(".feat-stick");
  if (stick && hasIO) {
    const screens = $$(".app", stick), dots = $$(".dots i", stick), feats = $$(".feat[data-feat]");
    const setActive = (n) => {
      screens.forEach((s, i) => s.classList.toggle("on", i === n));
      dots.forEach((d, i) => d.classList.toggle("on", i === n));
    };
    const fio = new IntersectionObserver((entries) => {
      for (const e of entries) if (e.isIntersecting) setActive(+e.target.dataset.feat);
    }, { rootMargin: "-45% 0px -45% 0px" });
    feats.forEach((f) => fio.observe(f));
  }

  // Mitteilung im Sperrbildschirm: gleitet herein, nur solange sichtbar
  const noti = $("#noti"), dayph = $("#dayph");
  if (noti && dayph) {
    let timers = [], visible = false;
    const clear = () => { timers.forEach(clearTimeout); timers = []; };
    const cycle = () => {
      clear();
      noti.classList.add("on");
      if (reduce.matches) return;
      timers.push(setTimeout(() => {
        noti.classList.remove("on");
        timers.push(setTimeout(cycle, 1400));
      }, 6000));
    };
    const start = () => { if (visible && !document.hidden) { clear(); timers.push(setTimeout(cycle, 500)); } };
    const stop = () => { clear(); noti.classList.add("on"); };
    if (hasIO && !reduce.matches) {
      noti.classList.remove("on");
      new IntersectionObserver((es) => {
        visible = es[0].isIntersecting;
        visible ? start() : stop();
      }, { threshold: 0.5 }).observe(dayph);
      document.addEventListener("visibilitychange", () => (document.hidden ? stop() : start()));
    } else noti.classList.add("on");
  }

  // Einrichten: iPhone oder Laptop und Android
  const tabs = $$('.seg [role="tab"]');
  const show = (t, focus) => {
    tabs.forEach((b) => {
      const on = b.dataset.t === t;
      b.setAttribute("aria-selected", String(on));
      b.tabIndex = on ? 0 : -1;
      $("#" + b.getAttribute("aria-controls")).dataset.on = String(on);
      if (on && focus) b.focus();
    });
  };
  tabs.forEach((b, i) => {
    b.addEventListener("click", () => show(b.dataset.t));
    b.addEventListener("keydown", (e) => {
      const d = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
      if (d) { e.preventDefault(); show(tabs[(i + d + tabs.length) % tabs.length].dataset.t, true); }
    });
  });
  const isIos = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  show(isIos ? "ios" : "desk");
  // Knöpfe "Auf dem iPhone installieren" wählen den iPhone-Reiter
  $$("[data-platform]").forEach((a) => a.addEventListener("click", () => show(a.dataset.platform)));

  // Aktiven Abschnitt in der Leiste markieren
  const links = $$('.nav nav a[href^="#"]'), secs = links.map((a) => document.getElementById(a.hash.slice(1)));
  const mark = () => {
    let cur = -1;
    secs.forEach((s, k) => { if (s && s.getBoundingClientRect().top < innerHeight * 0.4) cur = k; });
    // Nach dem Fragen-Abschnitt (Abschluss, Fuß) keinen Link markieren
    const faq = secs[secs.length - 1];
    if (faq && faq.getBoundingClientRect().bottom < innerHeight * 0.4) cur = -1;
    links.forEach((a, k) => (k === cur ? a.setAttribute("aria-current", "true") : a.removeAttribute("aria-current")));
  };
  addEventListener("scroll", mark, { passive: true });
  mark();
})();
