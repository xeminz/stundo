// Schulplaner-Server (Cloudflare Worker)
// - speichert die Daten pro Sync-Code (KV), damit Laptop und Handy dasselbe sehen
// - schickt alle 5 Minuten fällige Mitteilungen (Cron)
import { sendPush } from "./webpush.js";
import { dueMessages, viennaNow } from "./reminders.js";
import { summary, quickAction } from "./quick.js";

const CODE = /^[A-Z2-7]{20}$/;
const MAX_BYTES = 512 * 1024;
const TOMBSTONE_DAYS = 60;

function cors(env, req) {
  const origin = req.headers.get("Origin") || "";
  const allowed = (env.ALLOWED_ORIGINS || "*").split(",").map((s) => s.trim());
  const ok = allowed.includes("*") || allowed.includes(origin);
  return {
    "Access-Control-Allow-Origin": ok ? origin || "*" : allowed[0],
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
    "Access-Control-Max-Age": "86400",
    Vary: "Origin",
  };
}

const json = (data, headers, status = 200) =>
  new Response(JSON.stringify(data), { status, headers: { "Content-Type": "application/json", ...headers } });

export function mergeRecords(stored, incoming) {
  let changed = false;
  for (const r of Object.values(incoming || {})) {
    if (!r || typeof r.id !== "string" || typeof r.u !== "number") continue;
    const cur = stored[r.id];
    if (!cur || r.u > cur.u) { stored[r.id] = r; changed = true; }
  }
  const cutoff = Date.now() - TOMBSTONE_DAYS * 86400000;
  for (const [id, r] of Object.entries(stored)) if (r.del && r.u < cutoff) { delete stored[id]; changed = true; }
  return changed;
}

// Blockiert Adressen, die nicht im öffentlichen Internet liegen (SSRF-Schutz für /api/ical und Push-Abos)
export function isBlockedHost(host) {
  const h = String(host || "").toLowerCase().replace(/^\[|\]$/g, "").replace(/\.$/, "");
  if (!h || h === "localhost" || h.endsWith(".localhost") || h.endsWith(".local") || h.endsWith(".internal") || (!h.includes(".") && !h.includes(":"))) return true;
  if (h.includes(":")) return h === "::1" || h === "::" || /^(fc|fd|fe[89ab])/.test(h) || h.startsWith("::ffff:");
  const m = h.match(/^(\d+)\.(\d+)\.(\d+)\.(\d+)$/);
  if (m) {
    const a = +m[1], b = +m[2];
    return a === 0 || a === 10 || a === 127 || a >= 224 || (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168) || (a === 100 && b >= 64 && b <= 127);
  }
  return /^(\d+|0x[0-9a-f]+)$/.test(h);
}

async function loadRecords(env, code) {
  return (await env.SP.get(`data:${code}`, "json")) || {};
}

async function sendToAll(env, code, message) {
  const subs = (await env.SP.get(`subs:${code}`, "json")) || [];
  const keep = [];
  let sent = 0, retry = 0;
  for (const s of subs) {
    try {
      const status = await sendPush(s.sub, { ...message, code }, env);
      if (status === 404 || status === 410) continue;
      if (status < 300) sent++;
      else if (status === 429 || status >= 500) retry++; // vorübergehend, später nochmal versuchen
      keep.push(s);
    } catch (e) {
      console.log("push error", e?.message);
      retry++;
      keep.push(s);
    }
  }
  if (keep.length !== subs.length) await env.SP.put(`subs:${code}`, JSON.stringify(keep));
  return { sent, devices: subs.length, retry };
}

export async function runReminders(env, date = new Date()) {
  const now = viennaNow(date);
  const log = [];
  let cursor;
  do {
    const page = await env.SP.list({ prefix: "subs:", cursor });
    for (const k of page.keys) {
      const code = k.name.slice(5);
      try {
        const records = await loadRecords(env, code);
        const phoneAsks = !!(await env.SP.get(`sa:${code}`));
        for (const msg of dueMessages(records, now)) {
          if (phoneAsks && msg.key.startsWith("school:")) continue;
          const sentKey = `sent:${code}:${msg.key}`;
          if (await env.SP.get(sentKey)) continue;
          await env.SP.put(sentKey, "1", { expirationTtl: 3 * 86400 });
          const r = await sendToAll(env, code, { ...msg, badge: summary(records, now).hwSoon });
          // Kam bei keinem Gerät etwas an und der Push-Dienst war nur gestört: beim nächsten Lauf nochmal versuchen
          if (!r.sent && r.retry) await env.SP.delete(sentKey);
          log.push({ code: code.slice(0, 4) + "…", key: msg.key, ...r });
        }
      } catch (e) {
        // Ein kaputter Datensatz eines Nutzers darf die Mitteilungen aller anderen nicht blockieren
        console.log("reminder error", code.slice(0, 4), e?.message);
      }
    }
    cursor = page.list_complete ? undefined : page.cursor;
  } while (cursor);
  return { now, log };
}

export default {
  async fetch(req, env) {
    const h = cors(env, req);
    if (req.method === "OPTIONS") return new Response(null, { headers: h });
    const url = new URL(req.url);

    if (url.pathname === "/api/vapid") return json({ key: env.VAPID_PUBLIC }, h);
    if (req.method !== "POST") return json({ ok: true, app: "stundo" }, h);

    const raw = await req.text();
    if (raw.length > MAX_BYTES) return json({ error: "zu groß" }, h, 413);
    let body;
    try { body = JSON.parse(raw); } catch { return json({ error: "kein JSON" }, h, 400); }
    const code = String(body.code || "");
    if (!CODE.test(code)) return json({ error: "Sync-Code ungültig" }, h, 400);

    switch (url.pathname) {
      case "/api/sync": {
        const stored = await loadRecords(env, code);
        if (mergeRecords(stored, body.records)) await env.SP.put(`data:${code}`, JSON.stringify(stored));
        return json({ records: stored, time: Date.now() }, h);
      }
      case "/api/subscribe": {
        const sub = body.sub;
        if (!sub?.endpoint || !sub?.keys?.p256dh || !sub?.keys?.auth) return json({ error: "Abo fehlt" }, h, 400);
        let ep;
        try { ep = new URL(String(sub.endpoint)); } catch { return json({ error: "Abo ungültig" }, h, 400); }
        if (ep.protocol !== "https:" || isBlockedHost(ep.hostname) || String(sub.endpoint).length > 1024) return json({ error: "Abo ungültig" }, h, 400);
        const subs = ((await env.SP.get(`subs:${code}`, "json")) || []).filter((s) => s.sub.endpoint !== sub.endpoint);
        subs.push({ sub, device: String(body.device || "").slice(0, 60), added: Date.now() });
        await env.SP.put(`subs:${code}`, JSON.stringify(subs.slice(-10)));
        return json({ ok: true, devices: subs.length }, h);
      }
      case "/api/unsubscribe": {
        const subs = ((await env.SP.get(`subs:${code}`, "json")) || []).filter((s) => s.sub.endpoint !== body.endpoint);
        await env.SP.put(`subs:${code}`, JSON.stringify(subs));
        return json({ ok: true, devices: subs.length }, h);
      }
      case "/api/ical": {
        // Lädt einen Stundenplan-Kalender (iCal), weil Browser fremde Kalender wegen CORS nicht direkt lesen dürfen
        let target;
        try { target = new URL(String(body.url || "").replace(/^webcal:/i, "https:")); } catch { return json({ error: "Ungültiger Link" }, h, 400); }
        if (!/^https?:$/.test(target.protocol) || isBlockedHost(target.hostname)) return json({ error: "Ungültiger Link" }, h, 400);
        let res;
        try {
          // Weiterleitungen von Hand folgen, damit auch jedes Ziel geprüft wird
          for (let hop = 0; hop < 4; hop++) {
            res = await fetch(target, { headers: { "User-Agent": "Stundo/1.0 (Stundenplan-Import)", Accept: "text/calendar,*/*" }, redirect: "manual", signal: AbortSignal.timeout(15000) });
            const loc = res.status >= 300 && res.status < 400 && res.headers.get("Location");
            if (!loc) break;
            target = new URL(loc, target);
            if (!/^https?:$/.test(target.protocol) || isBlockedHost(target.hostname)) return json({ error: "Ungültiger Link" }, h, 400);
          }
        } catch { return json({ error: "Der Kalender-Server antwortet nicht." }, h, 502); }
        if (!res.ok) return json({ error: res.status === 401 || res.status === 403 ? "Kein Zugriff auf den Kalender. Ist der Link noch gültig?" : `Kalender nicht gefunden (Fehler ${res.status}).` }, h, 502);
        const text = await res.text();
        if (text.length > 4 * 1024 * 1024) return json({ error: "Kalender ist zu groß." }, h, 413);
        if (!text.includes("BEGIN:VCALENDAR")) return json({ error: "Unter dem Link ist kein Kalender (iCal)." }, h, 422);
        return json({ text }, h);
      }
      case "/api/widget": {
        // Kurzfassung für das iPhone-Widget (Scriptable)
        // Fragt das iPhone selbst nach Schulschluss (mit Ja/Nein-Knöpfen), dann keine doppelte Push-Mitteilung
        if (body.ask === true && !(await env.SP.get(`sa:${code}`))) await env.SP.put(`sa:${code}`, "1", { expirationTtl: 26 * 3600 });
        return json(summary(await loadRecords(env, code), viennaNow()), h);
      }
      case "/api/quick": {
        // Schnelle Aktionen ohne App: "Keine HÜ", "HÜ eintragen", "HÜ erledigt" (Widget, Kurzbefehle, Siri)
        const stored = await loadRecords(env, code);
        let result;
        try { result = quickAction(stored, viennaNow(), body); } catch (e) { return json({ error: e.message }, h, 400); }
        mergeRecords(stored, result.records);
        await env.SP.put(`data:${code}`, JSON.stringify(stored));
        return json({ ok: true, message: result.message, summary: summary(stored, viennaNow()) }, h);
      }
      case "/api/test-push": {
        const r = await sendToAll(env, code, {
          badge: summary(await loadRecords(env, code), viennaNow()).hwSoon,
          tag: "hue", title: "Schule aus! 🎒 (Test)", body: "Hast du heute eine HÜ bekommen?", url: "./app/?a=hue",
          date: viennaNow().date, test: true,
          actions: [{ action: "none", title: "Keine HÜ" }, { action: "add", title: "HÜ eintragen" }],
        });
        return json(r, h);
      }
    }
    return json({ error: "unbekannt" }, h, 404);
  },

  async scheduled(event, env, ctx) {
    ctx.waitUntil(runReminders(env, new Date(event.scheduledTime)).then((r) => r.log.length && console.log(JSON.stringify(r))));
  },
};
