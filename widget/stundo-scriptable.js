// Stundo für iPhone (Scriptable) · https://xeminz.github.io/stundo/
// Widgets für Home- und Sperrbildschirm, dazu „Keine HÜ“ und „HÜ eintragen“ ohne die App zu öffnen.
// Funktioniert auch als Kurzbefehl, mit Siri und mit dem Action-Button.

const CODE = "__SYNC_CODE__"; // dein Sync-Code aus Stundo (⚙️ → iPhone-Extras)
const API = "https://stundo.schulplaner-worker.workers.dev";
const APP = "https://xeminz.github.io/stundo/app/";

// ---------- Farben ----------
const C = {
  bg: Color.dynamic(new Color("#fffefb"), new Color("#1d2029")),
  ink: Color.dynamic(new Color("#191b22"), new Color("#eef0f6")),
  muted: Color.dynamic(new Color("#747785"), new Color("#8f94a3")),
  accent: Color.dynamic(new Color("#2457d6"), new Color("#7ea2ff")),
  warn: Color.dynamic(new Color("#c2410c"), new Color("#ff8a4c")),
  ok: Color.dynamic(new Color("#2f7d4f"), new Color("#5cc28a")),
  chip: Color.dynamic(new Color("#efece5"), new Color("#2a2e3a")),
};
const WD = ["So", "Mo", "Di", "Mi", "Do", "Fr", "Sa"];

function hue(f) {
  const base = f.replace(/(_\d+)?U?$/, "").replace(/_\d+$/, "");
  let h = 0;
  for (const c of base) h = (h * 31 + c.charCodeAt(0)) % 9973;
  return Math.round((h * 137.508) % 360);
}
function hsl(h, s, l) {
  s /= 100; l /= 100;
  const k = (n) => (n + h / 30) % 12, a = s * Math.min(l, 1 - l);
  const f = (n) => Math.round(255 * (l - a * Math.max(-1, Math.min(k(n) - 3, 9 - k(n), 1)))).toString(16).padStart(2, "0");
  return new Color(`#${f(0)}${f(8)}${f(4)}`);
}
const subjBg = (f) => Color.dynamic(hsl(hue(f), 75, 91), hsl(hue(f), 35, 24));
const subjFg = (f) => Color.dynamic(hsl(hue(f), 55, 28), hsl(hue(f), 70, 80));

function rel(days, iso) {
  if (days <= -1) return "überfällig";
  if (days === 0) return "heute";
  if (days === 1) return "morgen";
  const d = new Date(iso + "T12:00:00");
  if (days < 7) return WD[d.getDay()];
  return `${d.getDate()}.${d.getMonth() + 1}.`;
}

// ---------- Server ----------
const fm = FileManager.local();
const cachePath = fm.joinPath(fm.documentsDirectory(), "stundo-cache.json");

async function call(path, body = {}) {
  const r = new Request(API + path);
  r.method = "POST";
  r.headers = { "Content-Type": "application/json" };
  r.body = JSON.stringify({ code: CODE, ...body });
  r.timeoutInterval = 15;
  const res = await r.loadJSON();
  if (res.error) throw new Error(res.error);
  return res;
}
async function load() {
  try {
    const data = await call("/api/widget", { ask: true });
    fm.writeString(cachePath, JSON.stringify(data));
    return data;
  } catch (e) {
    if (fm.fileExists(cachePath)) return { ...JSON.parse(fm.readString(cachePath)), offline: true };
    throw e;
  }
}
const runUrl = (action) => `scriptable:///run/${encodeURIComponent(Script.name())}?action=${action}`;
// Antippen öffnet Stundo (in Safari), der Sync-Code steht nur im #-Teil und geht nicht an den Server
const appUrl = (q = "") => `${APP}${q}#c=${CODE}`;

// ---------- Nach Schulschluss fragen: Mitteilung mit „Nein“ / „Ja, eintragen“ ----------
const ASK_ID = "stundo-hue";
const askPath = fm.joinPath(fm.documentsDirectory(), "stundo-ask.txt");

async function planAsk(d) {
  if (d.offline) return;
  const at = d.school.askAt;
  if (!at || d.answered) {
    // schon beantwortet oder heute nichts: geplante/offene Frage wegräumen
    Notification.removePending([ASK_ID]);
    if (d.answered) Notification.removeDelivered([ASK_ID]);
    return;
  }
  const mark = `${d.date}@${at}`;
  if (fm.fileExists(askPath) && fm.readString(askPath) === mark) return; // schon geplant
  const [h, m] = at.split(":").map(Number);
  const when = new Date(); when.setHours(h, m, 0, 0);
  if (Date.now() - when.getTime() > 4 * 3600 * 1000) return; // zu spät, heute nicht mehr fragen
  const n = new Notification();
  n.identifier = ASK_ID;
  n.threadIdentifier = "stundo";
  n.title = "🎒 Schule aus!";
  n.subtitle = "Hast du heute HÜ bekommen?";
  const due = d.hw.filter((x) => x.days === 1).map((x) => x.subject);
  n.body = (d.school.today.length ? `Heute: ${[...new Set(d.school.today)].join(", ")}` : "")
    + (due.length ? `\nMorgen fällig: ${[...new Set(due)].join(", ")}` : "")
    + "\nGedrückt halten für Ja / Nein";
  n.sound = "default";
  n.openURL = appUrl("?a=hue");
  n.addAction("👍 Nein, keine HÜ", runUrl("none"));
  n.addAction("✏️ Ja, eintragen", runUrl("add"));
  if (when.getTime() > Date.now()) n.setTriggerDate(when);
  await n.schedule();
  fm.writeString(askPath, mark);
}

// ---------- Widget ----------
function chip(stack, f, size = 10) {
  const c = stack.addStack();
  c.backgroundColor = subjBg(f);
  c.cornerRadius = 5;
  c.setPadding(1, 5, 1, 5);
  const t = c.addText(f);
  t.font = Font.boldSystemFont(size);
  t.textColor = subjFg(f);
  t.lineLimit = 1;
}
function button(stack, label, action, filled) {
  const b = stack.addStack();
  b.url = runUrl(action);
  b.backgroundColor = filled ? C.accent : C.chip;
  b.cornerRadius = 9;
  b.setPadding(6, 8, 6, 8);
  b.centerAlignContent();
  b.addSpacer();
  const t = b.addText(label);
  t.font = Font.boldSystemFont(12);
  t.textColor = filled ? Color.white() : C.ink;
  b.addSpacer();
}
function header(w, d) {
  const h = w.addStack();
  h.centerAlignContent();
  const t = h.addText("Stundo");
  t.font = Font.boldSystemFont(13);
  t.textColor = C.accent;
  h.addSpacer();
  const s = h.addText(d.offline ? "offline" : d.school.end ? `Schluss ${d.school.end}` : "frei");
  s.font = Font.systemFont(11);
  s.textColor = C.muted;
}
function hwRow(w, x, small) {
  const r = w.addStack();
  r.centerAlignContent();
  r.spacing = 6;
  chip(r, x.subject);
  const t = r.addText(x.text || "(ohne Text)");
  t.font = Font.systemFont(small ? 12 : 13);
  t.textColor = C.ink;
  t.lineLimit = 1;
  r.addSpacer();
  const due = r.addText(rel(x.days, x.due));
  due.font = Font.semiboldSystemFont(11);
  due.textColor = x.days <= 1 ? C.warn : C.muted;
}
function testRow(w, x) {
  const r = w.addStack();
  r.centerAlignContent();
  r.spacing = 6;
  const n = r.addText(x.days === 0 ? "heute" : `${x.days} T`);
  n.font = Font.boldRoundedSystemFont(13);
  n.textColor = x.days <= 7 ? C.warn : C.accent;
  chip(r, x.subject);
  const k = r.addText(x.kind + (x.stoff ? "" : " · Stoff fehlt"));
  k.font = Font.systemFont(12);
  k.textColor = C.muted;
  k.lineLimit = 1;
}
const askNow = (d) => d.school.over && !d.answered;

function small(w, d) {
  header(w, d);
  w.addSpacer(6);
  if (askNow(d)) {
    const q = w.addText("Schule aus! HÜ bekommen?");
    q.font = Font.boldSystemFont(15);
    q.textColor = C.ink;
    w.addSpacer();
    w.url = appUrl("?a=hue");
    const h = w.addText("Tippen: Ja · Nein");
    h.font = Font.systemFont(12);
    h.textColor = C.muted;
    return;
  }
  const big = w.addText(String(d.hwSoon));
  big.font = Font.boldRoundedSystemFont(36);
  big.textColor = d.hwSoon ? C.warn : C.ok;
  const l = w.addText(d.hwSoon === 1 ? "HÜ bis morgen" : "HÜs bis morgen");
  l.font = Font.systemFont(12);
  l.textColor = C.muted;
  w.addSpacer();
  const t = d.tests[0];
  if (t) {
    const s = w.addText(`${t.subject} ${t.kind}: ${t.days === 0 ? "heute" : t.days === 1 ? "morgen" : `in ${t.days} Tagen`}`);
    s.font = Font.semiboldSystemFont(12);
    s.textColor = t.days <= 7 ? C.warn : C.ink;
    s.lineLimit = 2;
  }
  w.url = appUrl();
}

function medium(w, d, large) {
  w.url = appUrl(askNow(d) ? "?a=hue" : ""); // Knöpfe im Widget tragen weiter direkt ein
  header(w, d);
  w.addSpacer(large ? 10 : 6);
  if (askNow(d)) {
    const q = w.addText("Schule aus! Hast du heute eine HÜ bekommen?");
    q.font = Font.boldSystemFont(14);
    q.textColor = C.ink;
    q.lineLimit = 2;
    w.addSpacer(6);
  }
  const hws = d.hw.slice(0, large ? 6 : askNow(d) ? 1 : 3);
  if (hws.length) for (const x of hws) { hwRow(w, x); w.addSpacer(4); }
  else if (!askNow(d)) { const e = w.addText("Keine offenen HÜs 🎉"); e.font = Font.systemFont(13); e.textColor = C.muted; }
  if (large) {
    if (d.tests.length) {
      w.addSpacer(8);
      const h = w.addText("NÄCHSTE TESTS"); h.font = Font.boldSystemFont(10); h.textColor = C.muted;
      w.addSpacer(4);
      for (const x of d.tests.slice(0, 3)) { testRow(w, x); w.addSpacer(4); }
    }
    if (d.learn.length) {
      w.addSpacer(8);
      const h = w.addText("HEUTE LERNEN"); h.font = Font.boldSystemFont(10); h.textColor = C.muted;
      w.addSpacer(4);
      for (const x of d.learn.slice(0, 2)) { const r = w.addStack(); r.spacing = 6; chip(r, x.subject); const t = r.addText(x.task); t.font = Font.systemFont(12); t.textColor = C.ink; t.lineLimit = 1; w.addSpacer(4); }
    }
  } else if (d.tests[0] && !askNow(d)) {
    testRow(w, d.tests[0]);
  }
  w.addSpacer();
  const r = w.addStack();
  r.spacing = 8;
  button(r, d.answered === "none" ? "✓ Keine HÜ" : "Keine HÜ", "none", false);
  button(r, "+ HÜ eintragen", "add", true);
}

function accessory(w, d, family) {
  const t0 = d.tests[0];
  if (family === "accessoryInline") {
    const parts = [`📚 ${d.hwSoon} HÜ${d.hwSoon === 1 ? "" : "s"}`];
    if (t0) parts.push(`${t0.subject} in ${t0.days} T`);
    w.addText(parts.join(" · "));
  } else if (family === "accessoryCircular") {
    w.addAccessoryWidgetBackground = true;
    const s = w.addStack(); s.layoutVertically(); s.centerAlignContent();
    const n = s.addText(String(d.hwSoon)); n.font = Font.boldRoundedSystemFont(22); n.centerAlignText();
    const l = s.addText("HÜ"); l.font = Font.systemFont(10); l.centerAlignText();
  } else if (askNow(d)) {
    // Nach Schulschluss: groß fragen, Tippen öffnet Ja / Nein
    const a = w.addText("🎒 Schule aus!"); a.font = Font.boldSystemFont(14);
    const b = w.addText("Heute HÜ bekommen?"); b.font = Font.systemFont(13);
    const c = w.addText("Tippen: Ja · Nein"); c.font = Font.systemFont(11); c.textOpacity = 0.7;
  } else {
    const a = w.addText(askNow(d) ? "Schule aus! HÜ bekommen?" : `${d.hwSoon} HÜ${d.hwSoon === 1 ? "" : "s"} bis morgen`);
    a.font = Font.boldSystemFont(13);
    if (d.hw[0] && !askNow(d)) { const b = w.addText(`${d.hw[0].subject}: ${d.hw[0].text || "HÜ"}`); b.font = Font.systemFont(12); b.lineLimit = 1; }
    if (t0) { const c = w.addText(`${t0.subject} ${t0.kind} ${t0.days === 0 ? "heute" : t0.days === 1 ? "morgen" : `in ${t0.days} Tagen`}`); c.font = Font.systemFont(12); c.lineLimit = 1; }
  }
  w.url = appUrl(askNow(d) ? "?a=hue" : "");
}

async function buildWidget() {
  const w = new ListWidget();
  const family = config.widgetFamily || "medium";
  w.refreshAfterDate = new Date(Date.now() + 15 * 60 * 1000);
  let d;
  try { d = await load(); }
  catch (e) {
    const t = w.addText(CODE.startsWith("__") ? "Sync-Code fehlt: Skript aus Stundo neu kopieren." : "Stundo nicht erreichbar.");
    t.font = Font.systemFont(12);
    return w;
  }
  try { await planAsk(d); } catch (e) { console.log("Frage planen: " + e.message); }
  if (family.startsWith("accessory")) { accessory(w, d, family); return w; }
  w.backgroundColor = C.bg;
  w.setPadding(14, 14, 12, 14);
  if (family === "small") small(w, d);
  else medium(w, d, family === "large" || family === "extraLarge");
  return w;
}

// ---------- Aktionen ----------
async function say(msg) {
  if (config.runsWithSiri || config.runsInActionExtension) { Speech.speak(msg); }
  Script.setShortcutOutput(msg);
  const n = new Notification();
  n.title = "Stundo";
  n.body = msg;
  n.openURL = appUrl();
  await n.schedule();
}

async function actionNone() {
  const r = await call("/api/quick", { action: "none" });
  Notification.removeDelivered([ASK_ID]);
  await say(r.message);
}

async function pick(title, options, cancel = "Abbrechen") {
  const a = new Alert();
  a.title = title;
  for (const o of options) a.addAction(o);
  a.addCancelAction(cancel);
  const i = await a.presentSheet();
  return i < 0 ? null : options[i];
}

async function actionAdd(preset) {
  const d = await load();
  let subject = preset?.subject;
  if (!subject) {
    const first = d.todaySubjects.length ? d.todaySubjects : d.subjects;
    const rest = d.subjects.filter((f) => !first.includes(f));
    const opts = [...first, ...(rest.length ? ["Anderes Fach …"] : []), "Neues Fach …"];
    subject = await pick(d.todaySubjects.length ? "Welches Fach? (heute)" : "Welches Fach?", opts);
    if (!subject) return;
    if (subject === "Anderes Fach …") { subject = await pick("Welches Fach?", rest); if (!subject) return; }
    if (subject === "Neues Fach …") {
      const n = new Alert(); n.title = "Neues Fach"; n.addTextField("z. B. M, Deutsch"); n.addAction("Weiter"); n.addCancelAction("Abbrechen");
      if ((await n.present()) < 0) return;
      subject = n.textFieldValue(0).trim(); if (!subject) return;
    }
  }
  let text = preset?.text;
  if (text == null) {
    const a = new Alert();
    a.title = `HÜ in ${subject}`;
    a.message = "Was ist zu tun?";
    a.addTextField("z. B. Buch S. 42, Nr. 3–5");
    a.addAction("Weiter");
    a.addCancelAction("Abbrechen");
    if ((await a.present()) < 0) return;
    text = a.textFieldValue(0).trim();
  }
  const when = await pick("Bis wann?", ["Nächste Stunde im Fach", "Morgen", "In 1 Woche"]);
  if (!when) return;
  const add = (n) => { const x = new Date(); x.setDate(x.getDate() + n); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, "0")}-${String(x.getDate()).padStart(2, "0")}`; };
  const due = when === "Morgen" ? add(1) : when === "In 1 Woche" ? add(7) : "";
  const r = await call("/api/quick", { action: "hw", subject, text, due });
  Notification.removeDelivered([ASK_ID]);
  await say(r.message);
}

async function actionMenu() {
  const d = await load();
  const opts = ["HÜ eintragen", "Heute keine HÜ", ...(d.hw.length ? ["HÜ als erledigt markieren"] : []), "Stundo öffnen"];
  const c = await pick(d.school.over && !d.answered ? "Schule aus! Hast du HÜ bekommen?" : "Stundo", opts, "Schließen");
  if (c === "HÜ eintragen") return actionAdd();
  if (c === "Heute keine HÜ") return actionNone();
  if (c === "Stundo öffnen") return Safari.open(APP);
  if (c === "HÜ als erledigt markieren") {
    const labels = d.hw.map((x) => `${x.subject}: ${x.text || "HÜ"} (${rel(x.days, x.due)})`);
    const p = await pick("Welche HÜ ist erledigt?", labels);
    if (!p) return;
    const r = await call("/api/quick", { action: "done", id: d.hw[labels.indexOf(p)].id });
    await say(r.message);
  }
}

// ---------- Start ----------
try {
  if (config.runsInWidget || config.runsInAccessoryWidget) {
    Script.setWidget(await buildWidget());
  } else {
    // Aufruf über Widget-Knopf (?action=…), Kurzbefehl (Eingabe "none"/"add") oder direkt
    const input = (args.queryParameters?.action || args.shortcutParameter || args.plainTexts?.[0] || "").toString().toLowerCase().trim();
    if (["none", "keine hü", "keine hu", "nein"].includes(input)) await actionNone();
    else if (["add", "hü eintragen", "hu eintragen", "hü"].includes(input)) await actionAdd();
    else if (config.runsInApp && !input) {
      const choice = await pick("Stundo", ["Widget-Vorschau", "Menü öffnen"], "Schließen");
      if (choice === "Widget-Vorschau") await (await buildWidget()).presentMedium();
      else if (choice === "Menü öffnen") await actionMenu();
    } else await actionMenu();
  }
} catch (e) {
  if (config.runsInWidget) Script.setWidget(new ListWidget());
  else { const a = new Alert(); a.title = "Stundo"; a.message = e.message; a.addAction("OK"); await a.present(); Script.setShortcutOutput(e.message); }
}
Script.complete();
