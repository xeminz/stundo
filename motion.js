// Animationen der Stundo-Website. Siehe motion.css.
(() => {
  const root = document.documentElement;
  root.classList.add("motion", "m-ok");
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];

  // Hero: Text, dann füllt sich der Stundenplan Tag für Tag, dann Countdown und Mitteilung
  $$(".hero-text > *").forEach((el, i) => el.style.setProperty("--d", i * 90 + "ms"));
  $(".tt")?.style.setProperty("--d", "200ms");
  $$(".grid > div").forEach((el, i) => {
    const col = i % 6, row = Math.floor(i / 6);
    el.style.setProperty("--d", 450 + col * 110 + row * 35 + "ms");
    el.style.setProperty("--dd", 1300 + col * 90 + "ms");
  });
  $(".count")?.style.setProperty("--d", "1500ms");
  $(".notif")?.style.setProperty("--d", "2100ms");
  const go = () => requestAnimationFrame(() => requestAnimationFrame(() => root.classList.add("hero-in")));
  Promise.race([document.fonts?.ready, new Promise((r) => setTimeout(r, 500))]).then(go, go);

  // Countdown zählt herunter
  const num = $("[data-count-from]");
  if (num && !reduce) {
    const to = +num.textContent, from = +num.dataset.countFrom;
    num.textContent = from;
    setTimeout(() => {
      let v = from;
      const t = setInterval(() => { num.textContent = --v; if (v <= to) clearInterval(t); }, 110);
    }, 1800);
  }

  // Beim Scrollen einblenden
  $$(".lp .on").forEach((el, i) => el.style.setProperty("--dd", 0.6 + i * 0.45 + "s"));
  const io = new IntersectionObserver((entries) => {
    let i = 0;
    for (const e of entries) {
      if (!e.isIntersecting) continue;
      const el = e.target;
      if (el.hasAttribute("data-r")) el.style.setProperty("--d", Math.min(i++, 5) * 80 + "ms");
      el.classList.add("m-in");
      io.unobserve(el);
    }
  }, { rootMargin: "0px 0px -10% 0px" });
  $$(".sec, .day li, .cell, .faq details, .band .seg").forEach((el) => { el.dataset.r = ""; io.observe(el); });
  $$(".lp").forEach((el) => io.observe(el));

  // iPhone / Laptop umschalten: Schritte kommen nacheinander
  const showSteps = () => $$(".steps:not([hidden]) > .step").forEach((s, i) => {
    if (reduce) return;
    s.animate([{ opacity: 0, translate: "0 12px" }, { opacity: 1, translate: "0 0" }], { duration: 500, delay: i * 70, easing: "cubic-bezier(.16,1,.3,1)", fill: "backwards" });
  });
  $$(".seg button").forEach((b) => b.addEventListener("click", () => requestAnimationFrame(showSteps)));
  const band = $(".band");
  if (band) { const bo = new IntersectionObserver(([e]) => { if (e.isIntersecting) { showSteps(); bo.disconnect(); } }, { rootMargin: "0px 0px -20% 0px" }); bo.observe(band); }

  // Aktiven Abschnitt in der Kopfzeile markieren
  const links = $$('.top nav a[href^="#"]');
  const secs = links.map((a) => document.getElementById(a.hash.slice(1)));
  const onScroll = () => {
    let cur = -1;
    secs.forEach((s, k) => { if (s && s.getBoundingClientRect().top < innerHeight * 0.35) cur = k; });
    links.forEach((a, k) => a.classList.toggle("active", k === cur));
  };
  addEventListener("scroll", onScroll, { passive: true });
  onScroll();
})();
