/* ==========================================================
   Serverové funkce minima — e-mailové notifikace modulu Úkoly pro LAMA AGENCY.
   E-maily odcházejí přes schránku na Seznamu (smtp.seznam.cz). Adresa i heslo
   jsou v trezoru Googlu (Secret Manager) jako SMTP_USER a SMTP_PASS — nastavují se
   příkazem `firebase functions:secrets:set …`, v kódu ani v repozitáři nejsou.

   Komu se posílá, si správce nastaví v aplikaci (lama.html → ✉️ Notifikace),
   ukládá se do dokumentu meta/lamacfg, pole `notify`:
     notify: { agency:   {to:'a@x.cz, b@y.cz', newTask:true, done:true, remind:true, overdue:true},
               facility: {...}, internal: {...}, admin: {...} }

   Totéž pro 📋 Požadavky na správce v Plánování směn (lama.html?mode=plan):
   kolekce plan_tasks, nastavení v meta/plancfg.notify = { plan: {...} },
   funkce planNewTask / planDone / planDaily (společný kód: makeHandlers, SOURCES).

   Funkce:
   - lamaNewTask  — nový úkol → e-mail adresátům jeho záložky
   - lamaDone     — úkol přepnut na „hotovo" → e-mail i s tím, kdo ho dokončil
   - lamaDaily    — každé ráno v 7:00 (Praha) jeden e-mail na záložku:
                    „Blíží se termín" (úkol přešel 1/3 nebo 2/3 doby od zadání
                    do termínu — každá připomínka jen jednou, značí se do
                    úkolu do pole `remind`) a „Po termínu" (všechny otevřené
                    úkoly po termínu).
   ========================================================== */
const { setGlobalOptions } = require('firebase-functions/v2');
const { onDocumentCreated, onDocumentUpdated } = require('firebase-functions/v2/firestore');
const { onSchedule } = require('firebase-functions/v2/scheduler');
const { defineSecret } = require('firebase-functions/params');
const { logger } = require('firebase-functions');
const { initializeApp } = require('firebase-admin/app');
const { getFirestore, FieldValue } = require('firebase-admin/firestore');
const nodemailer = require('nodemailer');

initializeApp();
const db = getFirestore();
setGlobalOptions({ region: 'europe-west1', maxInstances: 3 });

const SMTP_USER = defineSecret('SMTP_USER');
const SMTP_PASS = defineSecret('SMTP_PASS');

/* Zdroje úkolů. Stejné funkce obsluhují LAMA (lama.html) i 📋 Požadavky na správce
   v Plánování směn (lama.html?mode=plan, kolekce plan_tasks, nastavení meta/plancfg).
   lists musí odpovídat LISTS v lama.html (pro plan: režim mode=plan). */
const BASE_URL = 'https://varhandavid19-lgtm.github.io/minimo-yfai/';
const SOURCES = {
  lama: { coll: 'lama', cfg: 'meta/lamacfg', url: BASE_URL + 'lama.html', def: 'agency',
          where: 'v modulu Úkoly pro LAMA AGENCY',
          lists: { agency: 'Úkoly pro LAMA AGENCY', facility: 'Facility meeting',
                   internal: 'Interní LAMA', admin: 'Požadavky na správce' } },
  plan: { coll: 'plan_tasks', cfg: 'meta/plancfg', url: BASE_URL + 'dovolenky.html', def: 'plan',
          where: 'v Plánování směn → 📋 Požadavky na správce',
          lists: { plan: 'Požadavky na správce (Plánování směn)' } }
};

/* ===== pomůcky ===== */
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const dateCz = s => { const p = String(s || '').slice(0, 10).split('-'); return p.length === 3 ? `${+p[2]}. ${+p[1]}. ${p[0]}` : String(s || ''); };
/* Dnešní datum v Praze jako RRRR-MM-DD (server běží v UTC). */
const todayPrague = () => new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Prague' }).format(new Date());
const dayNum = ds => Math.round(Date.parse(ds + 'T00:00:00Z') / 86400000);
/* Adresy z políčka v aplikaci — oddělené čárkou, středníkem nebo mezerou. */
const parseTo = s => [...new Set(String(s || '').split(/[\s,;]+/).map(x => x.trim().toLowerCase())
  .filter(x => /^[^@\s]+@[^@\s]+\.[a-z]{2,}$/i.test(x)))];

async function notifyCfgOf(src) {
  const s = await db.doc(src.cfg).get();
  return (s.exists && s.data().notify) || {};
}

let transport = null;
function mailer() {
  if (!transport) {
    transport = nodemailer.createTransport({
      host: 'smtp.seznam.cz', port: 465, secure: true,
      auth: { user: SMTP_USER.value(), pass: SMTP_PASS.value() }
    });
  }
  return transport;
}
/* Odešle e-mail a zapíše ho do mail_log (kdo, co, kdy, jestli prošel). */
async function send(to, subject, html, text) {
  const rec = { to, subject, at: FieldValue.serverTimestamp() };
  try {
    const info = await mailer().sendMail({
      from: `"minimo YFAI" <${SMTP_USER.value()}>`, to: to.join(', '), subject, html, text
    });
    rec.ok = true; rec.id = info.messageId || '';
    logger.info('E-mail odeslán', { to, subject });
  } catch (e) {
    rec.ok = false; rec.error = String(e && e.message || e);
    logger.error('E-mail se nepodařilo odeslat', { to, subject, error: rec.error });
  }
  await db.collection('mail_log').add(rec);
  return rec.ok;
}

/* Obsluha jednoho zdroje úkolů (SOURCES.lama / SOURCES.plan) — e-maily i ranní přehled. */
function makeHandlers(src) {
const APP_URL = src.url, LISTS = src.lists;
const listOf = t => (LISTS[t && t.list] ? t.list : src.def);
const notifyCfg = () => notifyCfgOf(src);
const wrap = (title, body) => `<div style="font-family:Segoe UI,Arial,sans-serif;font-size:14px;color:#16233a;max-width:640px">
  <div style="background:#1b4b8f;color:#fff;padding:12px 16px;border-radius:8px 8px 0 0;font-weight:700">minimo · YFAI — ${esc(title)}</div>
  <div style="border:1px solid #dde4ec;border-top:0;border-radius:0 0 8px 8px;padding:14px 16px">${body}
    <p style="margin:18px 0 0"><a href="${APP_URL}" style="background:#0d7377;color:#fff;padding:9px 14px;border-radius:6px;text-decoration:none;font-weight:700">Otevřít v minimu</a></p>
    <p style="margin:14px 0 0;font-size:11px;color:#6b7a90">Automatická zpráva z minima. Odběr upravuje správce ${esc(src.where)} → ✉️ Notifikace.</p>
  </div></div>`;
const taskRow = t => `<tr>
  <td style="padding:6px 8px;border-bottom:1px solid #eef1f5;white-space:nowrap"><b>${esc(t.no)}</b></td>
  <td style="padding:6px 8px;border-bottom:1px solid #eef1f5">${esc(t.task)}${t.area ? `<br><span style="color:#6b7a90;font-size:12px">${esc(t.area)}</span>` : ''}</td>
  <td style="padding:6px 8px;border-bottom:1px solid #eef1f5;white-space:nowrap">${esc(dateCz(t.due))}</td>
  <td style="padding:6px 8px;border-bottom:1px solid #eef1f5;white-space:nowrap">${esc(t.priority || 'běžná')}</td></tr>`;
const taskTable = (rows) => `<table style="border-collapse:collapse;width:100%;font-size:13px">
  <tr style="background:#eef3fb;text-align:left"><th style="padding:6px 8px">Č.</th><th style="padding:6px 8px">Úkol</th>
  <th style="padding:6px 8px">Termín</th><th style="padding:6px 8px">Priorita</th></tr>${rows.map(taskRow).join('')}</table>`;
const taskLine = t => `${t.no} · ${t.task} · termín ${dateCz(t.due)}${t.priority && t.priority !== 'běžná' ? ' · ' + t.priority : ''}`;

/* ===== 1) nový úkol ===== */
const newTask = async (event) => {
  const t = event.data && event.data.data(); if (!t) return;
  const list = listOf(t);
  const c = (await notifyCfg())[list] || {};
  const to = parseTo(c.to);
  if (!to.length || c.newTask === false) return;
  const subject = `Nový úkol ${t.no} — ${LISTS[list]}: ${String(t.task || '').slice(0, 60)}`;
  const body = `<p>V záložce <b>${esc(LISTS[list])}</b> přibyl nový úkol:</p>${taskTable([t])}
    <p style="margin:10px 0 0;color:#41506b">Zadal: ${esc(t.createdBy || '')} · ${esc(dateCz(t.createdOn))}</p>`;
  await send(to, subject, wrap('nový úkol', body),
    `Nový úkol v záložce ${LISTS[list]}:\n${taskLine(t)}\nZadal: ${t.createdBy || ''}\n\n${APP_URL}`);
};

/* ===== 1b) úkol hotový — i s tím, kdo dokončení zaklikl (pole closedBy) =====
   Posílá se jen při přechodu do stavu „hotovo", ne při každé další úpravě. */
const done = async (event) => {
  const before = event.data && event.data.before.data(), t = event.data && event.data.after.data();
  if (!before || !t || before.status === 'hotovo' || t.status !== 'hotovo') return;
  const list = listOf(t);
  const c = (await notifyCfg())[list] || {};
  const to = parseTo(c.to);
  if (!to.length || c.done === false) return;
  const who = t.closedBy || 'neuvedeno';
  const when = dateCz(t.closedOn || todayPrague());
  const subject = `Úkol ${t.no} hotov — ${LISTS[list]}: ${String(t.task || '').slice(0, 60)}`;
  const body = `<p>V záložce <b>${esc(LISTS[list])}</b> byl úkol označen jako <b style="color:#1f9254">hotový</b>:</p>${taskTable([t])}
    <p style="margin:10px 0 0;color:#41506b">Dokončení zaklikl(a): <b>${esc(who)}</b> · ${esc(when)}</p>
    ${t.note ? `<p style="margin:6px 0 0;color:#41506b">Poznámka: ${esc(t.note)}</p>` : ''}`;
  await send(to, subject, wrap('úkol hotov', body),
    `Úkol hotov v záložce ${LISTS[list]}:\n${taskLine(t)}\nDokončení zaklikl(a): ${who} · ${when}${t.note ? '\nPoznámka: ' + t.note : ''}\n\n${APP_URL}`);
};

/* ===== 2+3) ranní připomínky a souhrn po termínu ===== */
/* Které připomínky (1/3, 2/3 doby) úkol dnes nově dosáhl. Úkol po termínu
   připomínky nedostává — ten patří do souhrnu „Po termínu". */
function dueReminders(t, today) {
  if (!t.due || !t.createdOn) return [];
  const a = dayNum(String(t.createdOn).slice(0, 10)), b = dayNum(String(t.due).slice(0, 10)), d = dayNum(today);
  if (!(b > a) || d > b) return [];
  const sent = t.remind || {};
  const hit = [];
  [1, 2].forEach(k => {
    const at = a + Math.ceil((b - a) * k / 3);
    if (d >= at && !sent['t' + k]) hit.push('t' + k);
  });
  return hit;
}

const daily = async () => {
  const today = todayPrague();
  const cfg = await notifyCfg();
  const snap = await db.collection(src.coll).get();
  const byList = {};
  const marks = [];   // [ref, {remind}] — zapíše se až po odeslání
  snap.forEach(doc => {
    const t = doc.data();
    if (t.status === 'hotovo') return;
    const list = listOf(t);
    const L = byList[list] || (byList[list] = { soon: [], late: [], soonRefs: [] });
    if (t.due && t.due < today) { L.late.push(t); return; }
    const hit = dueReminders(t, today);
    if (hit.length) {
      L.soon.push(t);
      const remind = Object.assign({}, t.remind || {});
      hit.forEach(k => { remind[k] = today; });
      L.soonRefs.push([doc.ref, { remind }]);
    }
  });
  for (const list of Object.keys(byList)) {
    const c = cfg[list] || {}, to = parseTo(c.to), L = byList[list];
    if (!to.length) continue;
    const soon = c.remind === false ? [] : L.soon.sort((x, y) => String(x.due).localeCompare(String(y.due)));
    const late = c.overdue === false ? [] : L.late.sort((x, y) => String(x.due).localeCompare(String(y.due)));
    if (!soon.length && !late.length) continue;
    const parts = [], text = [];
    if (late.length) {
      parts.push(`<h3 style="color:#c0392b;margin:0 0 6px">Po termínu (${late.length})</h3>${taskTable(late)}`);
      text.push('PO TERMÍNU:', ...late.map(taskLine), '');
    }
    if (soon.length) {
      parts.push(`<h3 style="color:#b7791f;margin:${late.length ? '16px' : '0'} 0 6px">Blíží se termín (${soon.length})</h3>
        <p style="margin:0 0 6px;color:#41506b;font-size:12px">Uplynula třetina nebo dvě třetiny doby od zadání do termínu.</p>${taskTable(soon)}`);
      text.push('BLÍŽÍ SE TERMÍN:', ...soon.map(taskLine), '');
    }
    const subject = `${LISTS[list]}: ${late.length ? late.length + ' po termínu' : ''}${late.length && soon.length ? ', ' : ''}${soon.length ? soon.length + ' blíží se termín' : ''}`;
    const ok = await send(to, subject, wrap(`ranní přehled ${dateCz(today)}`, parts.join('')), text.join('\n') + '\n' + APP_URL);
    if (ok && c.remind !== false) marks.push(...L.soonRefs);
  }
  for (const [ref, data] of marks) await ref.update(data);
  logger.info('Ranní přehled hotov', { src: src.coll, today, lists: Object.keys(byList).length, marked: marks.length });
};
return { newTask, done, daily };
}

const LAMA = makeHandlers(SOURCES.lama), PLAN = makeHandlers(SOURCES.plan);
const opts = doc => ({ document: doc, secrets: [SMTP_USER, SMTP_PASS] });
const morning = { schedule: '0 7 * * *', timeZone: 'Europe/Prague', secrets: [SMTP_USER, SMTP_PASS] };
// Úkoly pro LAMA AGENCY (názvy funkcí beze změny, ať se při nasazení nic nemaže)
exports.lamaNewTask = onDocumentCreated(opts('lama/{id}'), LAMA.newTask);
exports.lamaDone    = onDocumentUpdated(opts('lama/{id}'), LAMA.done);
exports.lamaDaily   = onSchedule(morning, LAMA.daily);
// 📋 Požadavky na správce v Plánování směn
exports.planNewTask = onDocumentCreated(opts('plan_tasks/{id}'), PLAN.newTask);
exports.planDone    = onDocumentUpdated(opts('plan_tasks/{id}'), PLAN.done);
exports.planDaily   = onSchedule(morning, PLAN.daily);

/* ==========================================================
   Nákupní požadavky — pondělní soupis „PO ve schvalování" s prioritou vysoká a kritická.
   Každé pondělí v 7:00 (Praha). Adresy se nastavují v aplikaci
   (nakup.html → Administrace → ✉️ Pondělní soupis PO), pole meta/config.poWeeklyTo —
   v kódu nejsou, repozitář je veřejný. Bez adres se nic neposílá.
   ========================================================== */
const poWeeklyRun = async () => {
  const cs = await db.doc('meta/config').get();
  const cfg = cs.exists ? cs.data() : {};
  const to = parseTo(cfg.poWeeklyTo);
  if (!to.length) { logger.info('Pondělní soupis PO: nejsou nastavené adresy'); return; }
  const rates = cfg.rates || {};
  const eur = t => { const v = (Number(t.cena) || 0) * (Number(t.mnozstvi) || 0); return t.mena === 'EUR' ? v : v / (rates[t.mena] || 1); };
  const money = v => v.toLocaleString('cs-CZ', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' €';
  const snap = await db.collection('requests').where('status', '==', 've schvalování').get();
  const rank = { 'kritická': 0, 'vysoká': 1 };
  const list = snap.docs.map(d => d.data()).filter(t => t.priorita in rank)
    .sort((a, b) => rank[a.priorita] - rank[b.priorita] || String(a.created || '').localeCompare(String(b.created || '')));
  const today = todayPrague();
  const age = t => (t.created ? dayNum(today) - dayNum(String(t.created).slice(0, 10)) : '');
  const sum = list.reduce((a, t) => a + eur(t), 0);
  const td = (v, extra = '') => `<td style="padding:6px 8px;border-bottom:1px solid #eef1f5;vertical-align:top;${extra}">${v}</td>`;
  const rows = list.map(t => '<tr>' + td(`<b>${esc(t.poradove)}</b>`, 'white-space:nowrap')
    + td(esc(t.priorita), t.priorita === 'kritická' ? 'color:#c0392b;font-weight:700' : '')
    + td(esc(String(t.popis || t.duvod || '').slice(0, 140))) + td(esc(t.dodavatel || t.vyrobce || '—'))
    + td(money(eur(t)), 'text-align:right;white-space:nowrap') + td(esc(t.reqNo || '—'))
    + td(esc(t.authorName || '')) + td(age(t) === '' ? '' : age(t) + ' dní', 'white-space:nowrap') + '</tr>').join('');
  const head = ['Č.', 'Priorita', 'Popis', 'Dodavatel', 'Cena', 'Req.', 'Zadal', 'Od založení']
    .map(h => `<th style="padding:6px 8px;text-align:left">${h}</th>`).join('');
  const body = list.length
    ? `<p>Ve stavu <b>PO ve schvalování</b> s prioritou vysoká a kritická čeká <b>${list.length}</b> požadavků, celkem <b>${money(sum)}</b>.</p>
       <table style="border-collapse:collapse;width:100%;font-size:13px"><tr style="background:#eef3fb">${head}</tr>${rows}</table>`
    : '<p>Žádný požadavek s prioritou vysoká nebo kritická aktuálně nečeká na schválení PO.</p>';
  const html = `<div style="font-family:Segoe UI,Arial,sans-serif;font-size:14px;color:#16233a">
    <div style="background:#1b4b8f;color:#fff;padding:12px 16px;border-radius:8px 8px 0 0;font-weight:700">minimo · YFAI — PO ve schvalování ${esc(dateCz(today))}</div>
    <div style="border:1px solid #dde4ec;border-top:0;border-radius:0 0 8px 8px;padding:14px 16px">${body}
    <p style="margin:18px 0 0"><a href="${BASE_URL}nakup.html">Otevřít Nákupní požadavky</a></p>
    <p style="margin:14px 0 0;font-size:11px;color:#6b7a90">Automatická zpráva každé pondělí. Adresy upravuje správce v Administraci Nákupních požadavků.</p></div></div>`;
  const text = list.length ? list.map(t => `${t.poradove} · ${t.priorita} · ${t.popis || t.duvod || ''} · ${t.dodavatel || ''} · ${money(eur(t))}`).join('\n') : 'Nic nečeká.';
  await send(to, `PO ve schvalování – priorita vysoká a kritická: ${list.length}`, html, text);
};
exports.poWeekly = onSchedule({ schedule: '0 7 * * 1', timeZone: 'Europe/Prague', secrets: [SMTP_USER, SMTP_PASS] }, poWeeklyRun);
