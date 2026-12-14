// Kurzfassung für Widgets und schnelle Aktionen (Scriptable, Kurzbefehle, Siri).
// Reine Funktionen, damit sie sich testen lassen.

const dayNum = (iso) => Math.round(Date.UTC(...iso.split("-").map((n, i) => (i === 1 ? n - 1 : +n))) / 86400000);
const isoFromNum = (n) => new Date(n * 86400000).toISOString().slice(0, 10);
const dowOf = (iso) => ((new Date(dayNum(iso) * 86400000).getUTCDay() + 6) % 7) + 1; // 1 = Montag

const live = (records) => Object.values(records || {}).filter((r) => r && !r.del);
const lessonsOf = (records) => (!records?.timetable?.del && records?.timetable?.lessons) || [];
const holidaysOf = (records) => (!records?.holidays?.del && records?.holidays?.ranges) || [];

function lessonsOn(records, iso) {
  const d = dowOf(iso);
  if (d > 6 || holidaysOf(records).some(([a, b]) => iso >= a && iso <= b)) return [];
  return lessonsOf(records).filter((l) => l.d === d).sort((a, b) => a.s.localeCompare(b.s));
}

export function nextLessonDate(records, subject, fromIso) {
  for (let i = 1; i <= 60; i++) {
    const d = isoFromNum(dayNum(fromIso) + i);
    if (lessonsOn(records, d).some((l) => l.f === subject)) return d;
  }
  return null;
}

export function summary(records, now) {
  const t = now.date;
  const items = live(records);
  const today = lessonsOn(records, t);
  const end = today.length ? today.reduce((m, l) => (l.e > m ? l.e : m), "00:00") : null;
  const day = records?.[`day:${t}`];
  const hw = items.filter((r) => r.type === "hw" && !r.done && typeof r.due === "string")
    .sort((a, b) => a.due.localeCompare(b.due))
    .map((r) => ({ id: r.id, subject: r.subject, text: r.text || "", due: r.due, days: dayNum(r.due) - dayNum(t) }));
  const tests = items.filter((r) => r.type === "test" && typeof r.date === "string" && r.date >= t)
    .sort((a, b) => a.date.localeCompare(b.date))
    .map((r) => ({ subject: r.subject, kind: r.kind || "Test", date: r.date, time: r.time || "", days: dayNum(r.date) - dayNum(t),
      stoff: !!(r.stoff || "").trim(), planDone: (r.plan || []).filter((p) => p.done).length, planTotal: (r.plan || []).length }));
  const learn = [];
  for (const r of items) if (r.type === "test" && r.date > t) for (const p of r.plan || []) if (p.date === t && !p.done) learn.push({ subject: r.subject, task: p.task });
  const subjects = [...new Set(lessonsOf(records).map((l) => l.f))].sort();
  // Wann das iPhone (Scriptable) nach Schulschluss fragen soll, wie bei der Push-Mitteilung
  const cfg = records?.settings || {};
  const paused = cfg.pauseUntil && t <= cfg.pauseUntil;
  let askAt = null;
  if (end && cfg.notifySchool !== false && !paused) {
    const m = toMin(end) + (cfg.schoolDelay ?? 5);
    askAt = `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
  }
  return {
    date: t, dow: now.dow, minutes: now.minutes,
    school: { today: today.map((l) => l.f), end, over: !!end && now.minutes >= toMin(end), askAt },
    answered: day && !day.del ? day.status : null,
    hw: hw.slice(0, 12), hwOpen: hw.length, hwSoon: hw.filter((x) => x.days <= 1).length,
    tests: tests.slice(0, 6), learn,
    subjects, todaySubjects: [...new Set(today.map((l) => l.f))],
  };
}

const toMin = (t) => { const [h, m] = t.split(":").map(Number); return h * 60 + m; };

// Liefert die neuen bzw. geänderten Einträge, die gespeichert werden sollen.
export function quickAction(records, now, body, rand = () => Math.random().toString(36).slice(2, 9)) {
  const t = now.date;
  const u = Date.now();
  if (body.action === "none") {
    return { records: { [`day:${t}`]: { id: `day:${t}`, type: "day", date: t, status: "none", u } }, message: "Alles klar, heute keine HÜ ✓" };
  }
  if (body.action === "hw") {
    const subject = String(body.subject || "").trim().slice(0, 24);
    if (!subject) throw new Error("Fach fehlt");
    const text = String(body.text || "").trim().slice(0, 500);
    let due = String(body.due || "");
    if (!/^\d{4}-\d{2}-\d{2}$/.test(due) || isNaN(dayNum(due)) || isoFromNum(dayNum(due)) !== due) due = nextLessonDate(records, subject, t) || isoFromNum(dayNum(t) + 1);
    const id = `hw-${u.toString(36)}${rand()}`;
    const out = { [id]: { id, type: "hw", subject, text, due, done: false, created: t, u } };
    out[`day:${t}`] = { id: `day:${t}`, type: "day", date: t, status: "entered", u };
    return { records: out, message: `${subject}: bis ${due.slice(8, 10)}.${due.slice(5, 7)}. eingetragen ✓`, due };
  }
  if (body.action === "done") {
    const r = records?.[String(body.id || "")];
    if (!r || r.type !== "hw" || r.del) throw new Error("HÜ nicht gefunden");
    return { records: { [r.id]: { ...r, done: true, doneAt: u, u: Math.max(u, (r.u || 0) + 1) } }, message: "Erledigt ✓" };
  }
  throw new Error("Unbekannte Aktion");
}
