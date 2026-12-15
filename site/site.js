/* Stundo-Website: Zweigeräte-Live-Sync, Scroll-Scrubbed Manifest, 13:20-Chronologie,
   Live-Funktions-Demos, Geräte-Switch, Akkordeon. Ohne JS vollständig lesbar. */
(() => {
  window.__stundo = true;
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const root = document.documentElement;
  const reduce = matchMedia("(prefers-reduced-motion: reduce)");
  const fine = matchMedia("(pointer: fine)");
  const hasIO = "IntersectionObserver" in window;

  // 1. Hero-Zeilen freigeben
  requestAnimationFrame(() => requestAnimationFrame(() => root.classList.add("ready")));

  // 2. Scroll-Scrubbed Manifest vorbereiten (Wort-für-Wort-Spans)
  const manifestEl = $("#manifest-text");
  let manifestWords = [];
  if (manifestEl && !reduce.matches) {
    const rawNodes = [...manifestEl.childNodes];
    manifestEl.innerHTML = "";
    rawNodes.forEach((node) => {
      const isEm = node.nodeType === 1 && node.tagName === "EM";
      const text = node.textContent || "";
      text.split(/(\s+)/).forEach((part) => {
        if (!part) return;
        if (/^\s+$/.test(part)) {
          manifestEl.appendChild(document.createTextNode(part));
        } else {
          const sp = document.createElement("span");
          sp.className = isEm ? "w em" : "w";
          sp.textContent = part;
          manifestEl.appendChild(sp);
          manifestWords.push(sp);
        }
      });
    });
  }

  // 3. Scroll-Handler: Nav-Fortschritt, aktiver Nav-Link, Manifest-Scrub
  const progressBar = $("#nav-progress");
  const navLinks = $$('.nav nav a[href^="#"]');
  const navSecs = navLinks.map((a) => document.getElementById(a.hash.slice(1)));

  let ticking = false;
  const onScroll = () => {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(() => {
      ticking = false;
      const y = scrollY;
      const max = document.documentElement.scrollHeight - innerHeight;
      if (progressBar && max > 0) {
        progressBar.style.transform = `scaleX(${Math.min(1, Math.max(0, y / max))})`;
      }

      // Aktiver Navigationspunkt
      let cur = -1;
      navSecs.forEach((s, k) => {
        if (s && s.getBoundingClientRect().top < innerHeight * 0.4) cur = k;
      });
      const last = navSecs[navSecs.length - 1];
      if (last && last.getBoundingClientRect().bottom < innerHeight * 0.35) cur = -1;
      navLinks.forEach((a, k) => (k === cur ? a.setAttribute("aria-current", "true") : a.removeAttribute("aria-current")));

      // Manifest Wort-für-Wort am Scroll schrubben
      if (manifestEl && manifestWords.length) {
        const r = manifestEl.getBoundingClientRect();
        const start = innerHeight * 0.86;
        const end = innerHeight * 0.24;
        const progress = Math.min(1, Math.max(0, (start - r.top) / (start - end + r.height * 0.45)));
        const litCount = Math.round(progress * manifestWords.length);
        for (let i = 0; i < manifestWords.length; i++) {
          manifestWords[i].classList.toggle("lit", i < litCount);
        }
      }
    });
  };
  addEventListener("scroll", onScroll, { passive: true });
  onScroll();

  // 4. Scroll-Reveals & sich zeichnende 1px-Haarlinien
  const revealNodes = $$("[data-r], [data-rule]");
  if (!hasIO) {
    revealNodes.forEach((el) => el.classList.add("in"));
  } else {
    const io = new IntersectionObserver((entries) => {
      let i = 0;
      for (const e of entries) {
        if (!e.isIntersecting) continue;
        if (e.target.hasAttribute("data-r") && !e.target.style.getPropertyValue("--d")) {
          e.target.style.setProperty("--d", `${Math.min(i++, 4) * 55}ms`);
        }
        e.target.classList.add("in");
        io.unobserve(e.target);
      }
    }, { threshold: 0.12, rootMargin: "0px 0px -4% 0px" });
    revealNodes.forEach((el) => io.observe(el));
  }

  // 5. Dezenter magnetischer Zug auf primäre CTA-Buttons (max ±4px, nur Maus)
  if (fine.matches && !reduce.matches) {
    $$("[data-mag]").forEach((btn) => {
      btn.addEventListener("pointermove", (e) => {
        const r = btn.getBoundingClientRect();
        const dx = ((e.clientX - (r.left + r.width / 2)) / (r.width / 2)) * 4;
        const dy = ((e.clientY - (r.top + r.height / 2)) / (r.height / 2)) * 3;
        btn.style.transform = `translate3d(${dx.toFixed(1)}px, ${dy.toFixed(1)}px, 0)`;
      });
      btn.addEventListener("pointerleave", () => {
        btn.style.transform = "";
      });
    });
  }

  // 6. ZWEIGERÄTE-LIVE-SYNC (iPhone ↔ Laptop in Echtzeit)
  const phoneList = $("#sync-phone-list");
  const laptopList = $("#sync-laptop-list");
  const bridge = $("#sync-bridge");
  const syncState = $("#sync-state");
  const syncStateTxt = $("#sync-state-txt");
  const phoneBadge = $("#sync-phone-badge");
  const phoneCount = $("#sync-phone-count");
  const laptopCount = $("#sync-laptop-count");
  const laptopStatus = $("#sync-laptop-status");
  const resetBtn = $("#sync-reset");

  const askBox = $("#sync-ask");
  const askTitle = $("#sync-ask-title");
  const askSub = $("#sync-ask-sub");
  const askBtns = $("#sync-ask-btns");
  const qaBox = $("#sync-qa");
  const qaTask = $("#sync-qa-task");
  const qaDue = $("#sync-qa-due");

  if (phoneList && laptopList) {
    const baseItems = [
      { id: "m1", subj: "M", hue: 215, text: "Buch S. 42, Nr. 3–5", due: "morgen", soon: true, done: false },
      { id: "e1", subj: "E", hue: 140, text: "Vokabeln Unit 4", due: "Do", soon: false, done: false },
      { id: "d1", subj: "D", hue: 20, text: "Erörterung schreiben", due: "Fr", soon: false, done: false },
    ];
    let items = baseItems.map((x) => ({ ...x }));
    let askAnswered = null; // null | "none" | "added"

    const quickMap = {
      Bio: { subj: "B", hue: 150, text: "Arbeitsblatt Zellteilung", due: "Mi", soon: false },
      Info: { subj: "I", hue: 215, text: "SQL-Abfragen üben", due: "morgen", soon: true },
      Ph: { subj: "Ph", hue: 270, text: "Protokoll fertigstellen", due: "Fr", soon: false },
    };
    let activeSub = "Bio";

    const rowHTML = (it, device, flashId) => `
      <button type="button" class="hw-row${it.done ? " done" : ""}${flashId === it.id ? " flash-sync" : ""}" data-id="${it.id}" data-dev="${device}" aria-pressed="${it.done}">
        <span class="hw-cb"><svg viewBox="0 0 16 16"><path d="M3.5 8.5l3 3 6-6.5"/></svg></span>
        <span class="hw-tag" style="--h:${it.hue}">${it.subj}</span>
        <span class="hw-txt">${it.text}</span>
        <span class="hw-due${it.soon ? " soon" : ""}">${it.due}</span>
      </button>`;

    const updateMeta = () => {
      const open = items.filter((x) => !x.done).length;
      if (phoneCount) phoneCount.textContent = open === 0 ? "alle erledigt" : `${open} offen`;
      if (laptopCount) laptopCount.textContent = open === 0 ? "alle erledigt" : `${open} offen`;
      if (phoneBadge) {
        phoneBadge.textContent = String(open);
        phoneBadge.classList.toggle("zero", open === 0);
      }
      if (laptopStatus) {
        laptopStatus.textContent = askAnswered === "none"
          ? "Heute keine HÜ eingetragen"
          : askAnswered === "added"
          ? "Neue HÜ vom iPhone übernommen"
          : "Letzte Stunde heute: 13:15";
      }
    };

    const renderDevice = (device, flashId) => {
      const target = device === "phone" ? phoneList : laptopList;
      target.innerHTML = items.map((it) => rowHTML(it, device, flashId)).join("");
    };

    const fireSync = (fromDevice, flashId, label) => {
      if (resetBtn) resetBtn.classList.add("show");
      const toDevice = fromDevice === "phone" ? "laptop" : "phone";
      renderDevice(fromDevice, null);
      updateMeta();

      if (bridge) {
        bridge.classList.remove("fire-right", "fire-left");
        void bridge.offsetWidth;
        bridge.classList.add(fromDevice === "phone" ? "fire-right" : "fire-left");
      }
      if (syncState && syncStateTxt) {
        syncState.classList.add("syncing");
        syncStateTxt.textContent = label || "Synchronisiere …";
      }
      const delay = reduce.matches ? 0 : 150;
      setTimeout(() => {
        renderDevice(toDevice, flashId);
        updateMeta();
        if (syncState && syncStateTxt) {
          syncState.classList.remove("syncing");
          syncStateTxt.textContent = "Synchronisiert";
        }
      }, delay);
    };

    const onListClick = (e) => {
      const row = e.target.closest(".hw-row");
      if (!row) return;
      const item = items.find((x) => x.id === row.dataset.id);
      if (!item) return;
      item.done = !item.done;
      fireSync(row.dataset.dev, item.id, row.dataset.dev === "phone" ? "iPhone → Laptop" : "Laptop → iPhone");
    };
    phoneList.addEventListener("click", onListClick);
    laptopList.addEventListener("click", onListClick);

    // „Keine HÜ“ & „+ HÜ eintragen“ im iPhone
    const btnNo = $("#sync-no-hw");
    const btnAdd = $("#sync-add-hw");
    const btnSave = $("#sync-qa-save");

    if (btnNo) {
      btnNo.addEventListener("click", () => {
        askAnswered = "none";
        askBox.classList.add("settled");
        askTitle.textContent = "Heute keine HÜ ✓";
        askSub.textContent = "Status an alle Geräte übertragen.";
        askBtns.style.display = "none";
        qaBox.classList.remove("open");
        fireSync("phone", null, "iPhone → Laptop");
      });
    }
    if (btnAdd) {
      btnAdd.addEventListener("click", () => {
        askBtns.style.display = "none";
        qaBox.classList.add("open");
        if (resetBtn) resetBtn.classList.add("show");
      });
    }
    $$("#sync-qa-chips button").forEach((b) => {
      b.addEventListener("click", () => {
        activeSub = b.dataset.sub;
        $$("#sync-qa-chips button").forEach((x) => x.classList.toggle("on", x === b));
        const s = quickMap[activeSub];
        if (qaTask) qaTask.textContent = s.text;
        if (qaDue) qaDue.textContent = s.due;
      });
    });
    if (btnSave) {
      btnSave.addEventListener("click", () => {
        const s = quickMap[activeSub];
        const newId = "n" + Date.now();
        items.unshift({ id: newId, ...s, done: false });
        askAnswered = "added";
        qaBox.classList.remove("open");
        askBox.classList.add("settled");
        askTitle.textContent = "HÜ gespeichert ✓";
        askSub.textContent = `${activeSub}: ${s.text} · bis ${s.due}`;
        fireSync("phone", newId, "Neue HÜ → Laptop");
      });
    }

    if (resetBtn) {
      resetBtn.addEventListener("click", () => {
        items = baseItems.map((x) => ({ ...x }));
        askAnswered = null;
        askBox.classList.remove("settled");
        askTitle.textContent = "Schule aus! Hast du heute eine HÜ bekommen?";
        askSub.textContent = "Letzte Stunde: Informatik bis 13:15";
        askBtns.style.display = "";
        qaBox.classList.remove("open");
        resetBtn.classList.remove("show");
        if (syncStateTxt) syncStateTxt.textContent = "Synchronisiert";
        renderDevice("phone", null);
        renderDevice("laptop", null);
        updateMeta();
      });
    }

    renderDevice("phone", null);
    renderDevice("laptop", null);
    updateMeta();
  }

  // 7. 13:20-CHRONOLOGIE (Scroll-aktiv + klickbar)
  const bigClock = $("#big-clock");
  const lockVp = $("#lock-viewport");
  const chronoSteps = $$(".chrono-step[data-step]");
  const chronoTimes = ["13:15", "13:20", "13:21"];

  if (chronoSteps.length && lockVp) {
    const activateChrono = (idx) => {
      if (bigClock) bigClock.textContent = chronoTimes[idx];
      lockVp.dataset.step = String(idx);
      chronoSteps.forEach((s, k) => s.classList.toggle("active", k === idx));
    };
    chronoSteps.forEach((s, k) => s.addEventListener("click", () => activateChrono(k)));
    activateChrono(1);

    if (hasIO) {
      const cio = new IntersectionObserver((entries) => {
        for (const e of entries) {
          if (e.isIntersecting) activateChrono(Number(e.target.dataset.step));
        }
      }, { rootMargin: "-42% 0px -42% 0px" });
      chronoSteps.forEach((s) => cio.observe(s));
    }
  }

  // 8. FUNKTIONS-INDEX — Demo 01: Fach -> Abgabedatum
  const dueData = {
    mathe: { date: "Morgen, Di 15.12.", note: "Nächste Mathe-Stunde: 3. Stunde (09:50)", delta: "morgen" },
    englisch: { date: "Do, 17.12.", note: "Nächste Englisch-Stunde: 1. Stunde (08:00)", delta: "+3 Tage" },
    deutsch: { date: "Fr, 18.12.", note: "Nächste Deutsch-Stunde: 4. Stunde (10:45)", delta: "+4 Tage" },
    info: { date: "Mo, 21.12.", note: "Nächste Informatik-Stunde: 5. Stunde (11:45)", delta: "+7 Tage" },
  };
  const dueOut = $("#due-out");
  const dueDate = $("#due-date");
  const dueNote = $("#due-note");
  const dueDelta = $("#due-delta");
  $$(".due-controls button").forEach((b) => {
    b.addEventListener("click", () => {
      const d = dueData[b.dataset.sub];
      if (!d) return;
      $$(".due-controls button").forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
      if (dueDate) dueDate.textContent = d.date;
      if (dueNote) dueNote.textContent = d.note;
      if (dueDelta) dueDelta.textContent = d.delta;
      if (dueOut) {
        dueOut.classList.remove("tick");
        void dueOut.offsetWidth;
        dueOut.classList.add("tick");
      }
    });
  });

  // 9. FUNKTIONS-INDEX — Demo 02: Interaktiver KI-Lernplan
  const planItems = $$(".plan-item");
  const planBar = $("#plan-bar-fill");
  const planStat = $("#plan-stat");
  if (planItems.length) {
    const updatePlan = () => {
      const done = planItems.filter((x) => x.classList.contains("done")).length;
      if (planBar) planBar.style.width = `${Math.round((done / planItems.length) * 100)}%`;
      if (planStat) planStat.textContent = `${done}/${planItems.length} erledigt`;
    };
    planItems.forEach((it) => {
      it.addEventListener("click", () => {
        const d = it.classList.toggle("done");
        it.setAttribute("aria-pressed", String(d));
        updatePlan();
      });
    });
    updatePlan();
  }

  // 10. FUNKTIONS-INDEX — Demo 03: Stundenplan 3 Wege + Tage
  const ttBtns = $$(".tt-switch button");
  const ttPanes = $$(".tt-pane");
  ttBtns.forEach((b) => {
    b.addEventListener("click", () => {
      ttBtns.forEach((x) => x.setAttribute("aria-selected", String(x === b)));
      ttPanes.forEach((p) => p.classList.toggle("on", p.dataset.tt === b.dataset.tt));
    });
  });
  const dayMap = {
    Mo: [["Mathematik", "08:00 – 09:40"], ["Informatik", "11:45 – 13:15"]],
    Di: [["Programmieren", "08:00 – 09:40"], ["Ethik", "14:40 – 16:20"]],
    Mi: [["Englisch", "08:00 – 08:50"], ["Chemie", "10:45 – 12:25"]],
    Do: [["Betriebswirtschaft", "08:00 – 09:40"], ["Webentwicklung", "13:50 – 16:20"]],
    Fr: [["Geschichte", "08:55 – 10:40"], ["Deutsch", "11:45 – 13:15"]],
  };
  const dayRows = $("#day-rows");
  $$(".day-strip button").forEach((b) => {
    b.addEventListener("click", () => {
      $$(".day-strip button").forEach((x) => x.classList.toggle("on", x === b));
      const rows = dayMap[b.dataset.day] || [];
      if (dayRows) {
        dayRows.innerHTML = rows.map(([f, t]) => `<div><b>${f}</b><span>${t}</span></div>`).join("");
      }
    });
  });

  // 11. FUNKTIONS-INDEX — Demo 04: iPhone-Widget
  let wgN = 1;
  const wgT = $("#wg-t"), wgS = $("#wg-s"), wgL = $("#wg-l"), wgB = $("#wg-b");
  const syncWg = (sub) => {
    if (wgT) wgT.textContent = wgN === 0 ? "Keine offene HÜ" : `${wgN} HÜ${wgN > 1 ? "s" : ""} bis morgen`;
    if (wgS && sub) wgS.textContent = sub;
    if (wgL) wgL.textContent = wgN === 0 ? "Alles erledigt" : `${wgN} HÜ${wgN > 1 ? "s" : ""} bis morgen`;
    if (wgB) {
      wgB.textContent = String(wgN);
      wgB.style.display = wgN > 0 ? "grid" : "none";
    }
  };
  const wgNo = $("#wg-btn-no"), wgAdd = $("#wg-btn-add");
  if (wgNo) wgNo.addEventListener("click", () => { wgN = 0; syncWg("Schulschluss-Frage beantwortet · Mathe-Test in 2 Tagen"); });
  if (wgAdd) wgAdd.addEventListener("click", () => { wgN = Math.min(wgN + 1, 5); syncWg("HÜ hinzugefügt · Mathe-Test in 2 Tagen"); });

  // 12. EINRICHTEN: iPhone vs. Laptop & Android
  const setupTabs = $$('.setup-tabs [role="tab"]');
  const showSetup = (t, focus) => {
    setupTabs.forEach((b) => {
      const on = b.dataset.t === t;
      b.setAttribute("aria-selected", String(on));
      b.tabIndex = on ? 0 : -1;
      const p = $("#" + b.getAttribute("aria-controls"));
      if (p) p.dataset.on = String(on);
      if (on && focus) b.focus();
    });
  };
  setupTabs.forEach((b, i) => {
    b.addEventListener("click", () => showSetup(b.dataset.t));
    b.addEventListener("keydown", (e) => {
      const d = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
      if (d) { e.preventDefault(); showSetup(setupTabs[(i + d + setupTabs.length) % setupTabs.length].dataset.t, true); }
    });
  });
  const isIos = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  showSetup(isIos ? "ios" : "desk");
  $$("[data-platform]").forEach((a) => a.addEventListener("click", () => showSetup(a.dataset.platform)));

  // 13. FRAGEN-AKKORDEON
  $$(".qa-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      const item = btn.closest(".qa-item");
      const open = item.classList.toggle("open");
      btn.setAttribute("aria-expanded", String(open));
    });
  });
})();
