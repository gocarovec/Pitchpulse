/*!
 * PitchPulse HUD v4.3 – rozšiřující modul (pitchpulse-extensions.js)
 * ------------------------------------------------------------------
 * Připojení v index.html ZA pitchpulse-enhancements.js:
 *   <script src="./pitchpulse-extensions.js"></script>
 *
 * Pokrývá mezery z auditu:
 *  1) Trendy v čase: graf indexu výkonu, srovnání sezón, radar dovedností, heatmapa aktivity
 *  2) Retence: skutečná série týdnů, týdenní cíl, odznaky, plán na 14 dní, export připomínek (.ics),
 *     rychlý záznam předvyplněný z posledního tréninku
 *  3) Ekosystém: import GPX (vzdálenost, tep, sprinty), sloučení zálohy souborem (sync bez serveru),
 *     export zálohy obsahuje i data tohoto modulu
 *  4) Zápas: soutěž, domácí/venku, povrch, únava, úspěšnost přihrávek, souboje, xG
 *  5) Report pro trenéra jako samostatné HTML (tisk do PDF)
 *
 * Data modulu jsou v samostatném klíči localStorage (pitchpulse_ext_v1),
 * jádro aplikace (appState, pitchpulse_data_v1) zůstává beze změny.
 * Spoléhá na globální funkce a proměnné z index.html: appState, currentLang, t(),
 * commitChange(), createId(), validateBackupPayload(), showToast(), POSITION_DATA,
 * getMistakeLabel(), getAdviceText(), translateStoredType(), formatDate(), escapeHTML(),
 * showConfirmDialog(), switchTab(), openProfileModal(), getLocalDate(), isDateStr(), hasPos().
 */
(function () {
  'use strict';

  const EXT_KEY = 'pitchpulse_ext_v1';
  const PLAN_DAYS = 14;
  const SPRINT_KMH = 24;          // práh sprintu z GPS (km/h)
  const MAX_SPEED_KMH = 40;       // rychlosti nad tuto hodnotu považujeme za šum GPS
  const MAX_FILE_BYTES = 5 * 1024 * 1024;
  const MAX_TRKPTS = 50000;
  const MAX_SESSIONS = 500;

  // ==========================================
  // TEXTY (CS + EN; ostatní jazyky zatím padají na češtinu)
  // ==========================================
  const STR = {
    cs: {
      dash_title: 'Trendy & motivace',
      streak: 'Série týdnů',
      streak_unit: 'týdnů v řadě',
      goal: 'Týdenní cíl (aktivity)',
      goal_progress: 'Tento týden: {n} / {g}',
      locked: 'zamčeno',
      trend_idx: 'Vývoj indexu výkonu (posledních 20 na postu)',
      radar: 'Radar dovedností (větší plocha = méně opakovaných chyb)',
      heat: 'Aktivita za 12 týdnů',
      seasons: 'Srovnání sezón (průměrný rating)',
      pass_acc: 'Průměrná úspěšnost přihrávek',
      no_data: 'Zatím nedostatek dat',
      plan: 'Plán na 14 dní',
      plan_new: 'Vytvořit plán na nejčastější chybu',
      plan_none: 'Nejdřív zaznamenej chybu na tomto postu v tréninku.',
      plan_progress: 'Splněno {n} / 14 dní',
      plan_reset: 'Zrušit plán',
      plan_reset_title: 'Zrušit plán?',
      plan_reset_body: 'Zaškrtnuté dny se smažou. Historie tréninků zůstane.',
      ics: 'Export připomínek (.ics)',
      ics_summary: 'PitchPulse: {m}',
      quick: 'Rychlý záznam',
      quick_hint: 'Předvyplní formulář tréninku podle posledního na postu. Před uložením zkontroluj.',
      quick_toast: 'Formulář předvyplněn, zkontroluj a ulož',
      gpx: 'Import GPX (hodinky / Strava)',
      gpx_err: 'GPX soubor nelze přečíst nebo neobsahuje trasu.',
      gpx_ok: 'GPS trénink importován',
      sessions: 'GPS tréninky',
      sessions_none: 'Zatím žádný importovaný GPS trénink.',
      sprints: 'sprintů',
      del_title: 'Smazat záznam?',
      del_body: 'Import z GPX bude odstraněn.',
      merge: 'Sloučit zálohu (sync souborem)',
      merge_title: 'Sloučit zálohu?',
      merge_body: 'Do tvých dat se přidají jen záznamy, které tam ještě nejsou. Profil ani stávající záznamy se nemění.',
      merge_done: 'Přidáno záznamů: {n}',
      merge_none: 'Záloha neobsahuje nic nového.',
      report: 'Report pro trenéra (HTML, tisk do PDF)',
      rep_title: 'Report hráče',
      rep_summary: 'Souhrn',
      rep_top: 'Nejčastější chyby na postu',
      rep_matches: 'Poslední zápasy',
      rep_trainings: 'Poslední tréninky',
      rep_footer: 'Vygenerováno v PitchPulse. Data zůstala na zařízení hráče.',
      rep_print: 'Tisk / uložit jako PDF',
      meta_title: 'Doplnění zápasu',
      meta_pick: 'Zápas',
      meta_comp: 'Soutěž',
      meta_venue: 'Domácí / venku',
      meta_surface: 'Povrch',
      meta_pass: 'Úspěšnost přihrávek (%)',
      meta_duels: 'Vyhrané souboje (%)',
      meta_xg: 'xG',
      meta_fatigue: 'Únava (1–5)',
      meta_note: 'Zranění / poznámka',
      meta_save: 'Uložit doplnění',
      meta_saved: 'Doplnění zápasu uloženo',
      meta_recent: 'Naposledy doplněné zápasy',
      meta_none: 'Zatím žádné doplněné zápasy.',
      comp_league: 'Liga',
      comp_cup: 'Pohár',
      comp_friendly: 'Přátelský',
      comp_other: 'Jiné',
      venue_home: 'Doma',
      venue_away: 'Venku',
      surf_grass: 'Tráva',
      surf_artificial: 'Umělka',
      surf_indoor: 'Hala',
      b_tr10: '10 tréninků',
      b_tr50: '50 tréninků',
      b_m1: 'První zápas',
      b_m10: '10 zápasů',
      b_min500: '500 minut v zápasech',
      b_str4: '4 týdny v řadě',
      b_str8: '8 týdnů v řadě',
      b_sprint50: '50 GPS sprintů',
      b_plan: 'Plán dokončen',
      b_gk5: '5 čistých kont',
      rep_gen: 'Vygenerováno'
    },
    en: {
      dash_title: 'Trends & motivation',
      streak: 'Week streak',
      streak_unit: 'weeks in a row',
      goal: 'Weekly goal (activities)',
      goal_progress: 'This week: {n} / {g}',
      locked: 'locked',
      trend_idx: 'Performance index trend (last 20 at this position)',
      radar: 'Skill radar (bigger area = fewer repeated mistakes)',
      heat: 'Activity over 12 weeks',
      seasons: 'Season comparison (average rating)',
      pass_acc: 'Average pass accuracy',
      no_data: 'Not enough data yet',
      plan: '14-day plan',
      plan_new: 'Create plan for most frequent mistake',
      plan_none: 'First log a mistake for this position in a training.',
      plan_progress: 'Done {n} / 14 days',
      plan_reset: 'Cancel plan',
      plan_reset_title: 'Cancel plan?',
      plan_reset_body: 'Checked days will be removed. Training history stays.',
      ics: 'Export reminders (.ics)',
      ics_summary: 'PitchPulse: {m}',
      quick: 'Quick log',
      quick_hint: 'Pre-fills the training form from your last one at this position. Review before saving.',
      quick_toast: 'Form pre-filled, review and save',
      gpx: 'Import GPX (watch / Strava)',
      gpx_err: 'The GPX file cannot be read or has no track.',
      gpx_ok: 'GPS session imported',
      sessions: 'GPS sessions',
      sessions_none: 'No imported GPS session yet.',
      sprints: 'sprints',
      del_title: 'Delete record?',
      del_body: 'The GPX import will be removed.',
      merge: 'Merge backup (file sync)',
      merge_title: 'Merge backup?',
      merge_body: 'Only records that are not in your data yet will be added. Profile and existing records stay unchanged.',
      merge_done: 'Records added: {n}',
      merge_none: 'The backup has nothing new.',
      report: 'Coach report (HTML, print to PDF)',
      rep_title: 'Player report',
      rep_summary: 'Summary',
      rep_top: 'Most frequent mistakes at this position',
      rep_matches: 'Recent matches',
      rep_trainings: 'Recent trainings',
      rep_footer: 'Generated by PitchPulse. Data stayed on the player\'s device.',
      rep_print: 'Print / save as PDF',
      meta_title: 'Match details',
      meta_pick: 'Match',
      meta_comp: 'Competition',
      meta_venue: 'Home / away',
      meta_surface: 'Surface',
      meta_pass: 'Pass accuracy (%)',
      meta_duels: 'Duels won (%)',
      meta_xg: 'xG',
      meta_fatigue: 'Fatigue (1–5)',
      meta_note: 'Injury / note',
      meta_save: 'Save details',
      meta_saved: 'Match details saved',
      meta_recent: 'Recently detailed matches',
      meta_none: 'No detailed matches yet.',
      comp_league: 'League',
      comp_cup: 'Cup',
      comp_friendly: 'Friendly',
      comp_other: 'Other',
      venue_home: 'Home',
      venue_away: 'Away',
      surf_grass: 'Grass',
      surf_artificial: 'Artificial',
      surf_indoor: 'Indoor',
      b_tr10: '10 trainings',
      b_tr50: '50 trainings',
      b_m1: 'First match',
      b_m10: '10 matches',
      b_min500: '500 match minutes',
      b_str4: '4 weeks in a row',
      b_str8: '8 weeks in a row',
      b_sprint50: '50 GPS sprints',
      b_plan: 'Plan completed',
      b_gk5: '5 clean sheets',
      rep_gen: 'Generated'
    }
  };

  function tx(key, vars) {
    const dict = STR[typeof currentLang !== 'undefined' ? currentLang : 'cs'] || STR.cs;
    let s = dict[key] !== undefined ? dict[key] : (STR.cs[key] !== undefined ? STR.cs[key] : key);
    if (vars) s = s.replace(/\{(\w+)\}/g, (m, k) => (k in vars ? String(vars[k]) : m));
    return s;
  }

  // ==========================================
  // STAV MODULU (samostatný localStorage klíč)
  // ==========================================
  const numOrNull = (v, max) => {
    if (v === '' || v === null || v === undefined) return null;
    const n = Number(v);
    return Number.isFinite(n) ? Math.min(max, Math.max(0, n)) : null;
  };

  function sanitizeMeta(v) {
    if (!v || typeof v !== 'object') return null;
    const COMP = ['league', 'cup', 'friendly', 'other'];
    const VENUE = ['home', 'away'];
    const SURF = ['grass', 'artificial', 'indoor'];
    const out = {
      comp: COMP.includes(v.comp) ? v.comp : null,
      venue: VENUE.includes(v.venue) ? v.venue : null,
      surface: SURF.includes(v.surface) ? v.surface : null,
      passAcc: numOrNull(v.passAcc, 100),
      duelsWon: numOrNull(v.duelsWon, 100),
      xg: numOrNull(v.xg, 10),
      fatigue: [1, 2, 3, 4, 5].includes(Number(v.fatigue)) ? Number(v.fatigue) : null,
      note: typeof v.note === 'string' ? v.note.slice(0, 300) : ''
    };
    const hasAny = out.comp || out.venue || out.surface || out.passAcc !== null ||
      out.duelsWon !== null || out.xg !== null || out.fatigue !== null || out.note;
    return hasAny ? out : null;
  }

  function sanitizeSession(s) {
    if (!s || typeof s !== 'object' || !isDateStr(s.date)) return null;
    const dur = Number(s.durationMin);
    const dist = Number(s.distanceKm);
    if (!Number.isFinite(dur) || !Number.isFinite(dist)) return null;
    return {
      id: Number(s.id) || Date.now(),
      date: s.date,
      name: typeof s.name === 'string' ? s.name.slice(0, 60) : 'GPS',
      durationMin: Math.round(dur),
      distanceKm: Math.round(dist * 100) / 100,
      maxKmh: Number.isFinite(Number(s.maxKmh)) ? Math.round(Number(s.maxKmh) * 10) / 10 : 0,
      sprints: Math.max(0, Math.round(Number(s.sprints) || 0)),
      avgHr: Number.isFinite(Number(s.avgHr)) ? Math.round(Number(s.avgHr)) : null,
      maxHr: Number.isFinite(Number(s.maxHr)) ? Math.round(Number(s.maxHr)) : null
    };
  }

  function defaultExt() {
    return { weeklyGoal: 2, sessions: [], matchMeta: {}, plan: null };
  }

  function sanitizeExt(p) {
    const d = defaultExt();
    const goal = Math.min(7, Math.max(1, Math.round(Number(p.weeklyGoal) || d.weeklyGoal)));
    const sessions = Array.isArray(p.sessions)
      ? p.sessions.map(sanitizeSession).filter(Boolean).slice(0, MAX_SESSIONS)
      : [];
    const matchMeta = {};
    if (p.matchMeta && typeof p.matchMeta === 'object') {
      for (const [k, v] of Object.entries(p.matchMeta)) {
        const clean = sanitizeMeta(v);
        if (clean) matchMeta[k] = clean;
      }
    }
    let plan = null;
    if (p.plan && hasPos(p.plan.pos) && typeof p.plan.mistake === 'string' &&
        isDateStr(p.plan.start) && Array.isArray(p.plan.done) && p.plan.done.length === PLAN_DAYS) {
      plan = { pos: p.plan.pos, mistake: p.plan.mistake, start: p.plan.start, done: p.plan.done.map(Boolean) };
    }
    return { weeklyGoal: goal, sessions, matchMeta, plan };
  }

  function loadExt() {
    try {
      const raw = localStorage.getItem(EXT_KEY);
      if (!raw) return defaultExt();
      const parsed = JSON.parse(raw);
      return parsed && typeof parsed === 'object' ? sanitizeExt(parsed) : defaultExt();
    } catch (e) {
      return defaultExt();
    }
  }

  let ext = loadExt();

  function saveExt() {
    try {
      localStorage.setItem(EXT_KEY, JSON.stringify(ext));
      return true;
    } catch (e) {
      showToast(t('toast_save_err'));
      return false;
    }
  }

  // ==========================================
  // DATOVÉ HELPERY
  // ==========================================
  const today = () => getLocalDate();

  function shiftDays(ds, n) {
    const [y, m, d] = ds.split('-').map(Number);
    const dt = new Date(Date.UTC(y, m - 1, d));
    dt.setUTCDate(dt.getUTCDate() + n);
    return dt.toISOString().slice(0, 10);
  }

  function mondayOf(ds) {
    const [y, m, d] = ds.split('-').map(Number);
    const dt = new Date(Date.UTC(y, m - 1, d));
    const dow = dt.getUTCDay() || 7;
    dt.setUTCDate(dt.getUTCDate() - dow + 1);
    return dt.toISOString().slice(0, 10);
  }

  function msToLocalDate(ms) {
    const d = new Date(ms);
    const p = n => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
  }

  // Fotbalová sezóna začíná v červenci: 2026-08-15 -> "2026/27"
  function season(ds) {
    const y = Number(ds.slice(0, 4));
    const m = Number(ds.slice(5, 7));
    const s = m >= 7 ? y : y - 1;
    return `${s}/${String(s + 1).slice(-2)}`;
  }

  function esc(v) { return escapeHTML(v); }

  function activityCounts() {
    const map = {};
    const add = ds => { if (isDateStr(ds)) map[ds] = (map[ds] || 0) + 1; };
    appState.trainings.forEach(x => add(x.date));
    appState.gymLogs.forEach(x => add(x.date));
    appState.matches.forEach(x => add(x.date));
    ext.sessions.forEach(x => add(x.date));
    return map;
  }

  // Série = počet po sobě jdoucích týdnů s aktivitou. Běžící týden se počítá,
  // pokud už něco obsahuje; jinak série pokračuje od minulého týdne.
  function streakWeeks(counts) {
    const weeks = new Set(Object.keys(counts).map(mondayOf));
    let cur = mondayOf(today());
    if (!weeks.has(cur)) cur = shiftDays(cur, -7);
    let n = 0;
    while (weeks.has(cur)) {
      n++;
      cur = shiftDays(cur, -7);
    }
    return n;
  }

  function thisWeekCount(counts) {
    const mon = mondayOf(today());
    let n = 0;
    for (let i = 0; i < 7; i++) n += counts[shiftDays(mon, i)] || 0;
    return n;
  }

  const posTrainings = pos => appState.trainings.filter(tr => tr.positionAtTime === pos);
  const posMatches = pos => appState.matches.filter(m => m.positionAtTime === pos);

  function topMistakes(pos, n) {
    const info = POSITION_DATA[pos];
    if (!info) return [];
    const counts = {};
    posTrainings(pos).forEach(tr => (tr.mistakes || []).forEach(m => {
      if (info.advice[m]) counts[m] = (counts[m] || 0) + 1;
    }));
    return Object.entries(counts).sort((a, b) => b[1] - a[1]).slice(0, n);
  }

  function badgeList() {
    const pos = appState.profile.position;
    const mins = appState.matches.reduce((s, m) => s + m.minutes, 0);
    const sprints = ext.sessions.reduce((s, x) => s + (x.sprints || 0), 0);
    const streak = streakWeeks(activityCounts());
    const cleanSheets = appState.matches
      .filter(m => m.positionAtTime === 'GK')
      .reduce((s, m) => s + m.goals, 0);
    const list = [
      ['tr10', appState.trainings.length >= 10],
      ['tr50', appState.trainings.length >= 50],
      ['m1', appState.matches.length >= 1],
      ['m10', appState.matches.length >= 10],
      ['min500', mins >= 500],
      ['str4', streak >= 4],
      ['str8', streak >= 8],
      ['sprint50', sprints >= 50],
      ['plan', !!ext.plan && ext.plan.done.every(Boolean)]
    ];
    if (pos === 'GK') list.push(['gk5', cleanSheets >= 5]);
    return list.map(([k, ok]) => ({ k, ok }));
  }

  // ==========================================
  // GRAFIKY (čisté SVG, bez knihoven)
  // ==========================================
  function noDataHtml() {
    return `<p class="text-xs font-mono text-slate-500">${esc(tx('no_data'))}</p>`;
  }

  function lineSvg(values) {
    if (values.length < 2) return noDataHtml();
    const W = 320, H = 120, P = 20;
    const x = i => P + i * (W - 2 * P) / (values.length - 1);
    const y = v => H - P - ((Math.min(10, Math.max(1, v)) - 1) / 9) * (H - 2 * P);
    const pts = values.map((v, i) => `${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(' ');
    const dots = values.map((v, i) =>
      `<circle cx="${x(i).toFixed(1)}" cy="${y(v).toFixed(1)}" r="2.5" fill="#00ff88"/>`).join('');
    const grid = [1, 5, 10].map(g =>
      `<line x1="${P}" x2="${W - P}" y1="${y(g)}" y2="${y(g)}" stroke="rgba(0,243,255,0.15)" stroke-dasharray="3 4"/>` +
      `<text x="2" y="${y(g) + 3}" font-size="9" fill="#94a3b8">${g}</text>`).join('');
    return `<svg viewBox="0 0 ${W} ${H}" class="w-full h-auto">${grid}` +
      `<polyline fill="none" stroke="#00f3ff" stroke-width="2" stroke-linejoin="round" points="${pts}"/>${dots}</svg>`;
  }

  function radarSvg(pos) {
    const info = POSITION_DATA[pos];
    const trs = posTrainings(pos);
    const n = trs.length;
    if (!info || !n) return noDataHtml();

    const cx = 110, cy = 100, R = 78;
    const angle = i => -Math.PI / 2 + i * 2 * Math.PI / info.mistakes.length;
    const vert = (i, scale) => [cx + Math.cos(angle(i)) * R * scale, cy + Math.sin(angle(i)) * R * scale];

    const counts = {};
    info.mistakes.forEach(m => { counts[m] = 0; });
    trs.forEach(tr => (tr.mistakes || []).forEach(m => { if (m in counts) counts[m]++; }));

    const scores = info.mistakes.map(m => Math.max(0.06, 1 - counts[m] / n));
    const ringPts = f => info.mistakes.map((_, i) => vert(i, f).map(v => v.toFixed(1)).join(',')).join(' ');
    const axes = info.mistakes.map((_, i) => {
      const [x2, y2] = vert(i, 1);
      return `<line x1="${cx}" y1="${cy}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="rgba(0,243,255,0.2)"/>`;
    }).join('');
    const shape = scores.map((s, i) => vert(i, s).map(v => v.toFixed(1)).join(',')).join(' ');
    const labels = info.mistakes.map((_, i) => {
      const [lx, ly] = vert(i, 1.18);
      return `<text x="${lx.toFixed(1)}" y="${(ly + 3).toFixed(1)}" font-size="10" text-anchor="middle" fill="#67e8f9">${i + 1}</text>`;
    }).join('');

    const legend = info.mistakes.map((m, i) =>
      `<li class="flex justify-between gap-2"><span class="truncate">${i + 1}. ${esc(getMistakeLabel(pos, m))}</span>` +
      `<span class="font-mono text-emerald-300 shrink-0">${Math.round(scores[i] * 100)} %</span></li>`).join('');

    return `<svg viewBox="0 0 220 200" class="w-full max-w-xs mx-auto h-auto">` +
      `<polygon points="${ringPts(1)}" fill="none" stroke="rgba(0,243,255,0.25)"/>` +
      `<polygon points="${ringPts(0.5)}" fill="none" stroke="rgba(0,243,255,0.12)"/>` +
      `${axes}<polygon points="${shape}" fill="rgba(0,255,136,0.25)" stroke="#00ff88" stroke-width="2"/>${labels}</svg>` +
      `<ol class="text-[11px] text-slate-300 space-y-1 mt-2">${legend}</ol>`;
  }

  function heatSvg(counts) {
    const mon = mondayOf(today());
    const cell = 14, gap = 3;
    let cells = '';
    for (let w = 0; w < 12; w++) {
      for (let d = 0; d < 7; d++) {
        const ds = shiftDays(mon, -7 * (11 - w) + d);
        const c = counts[ds] || 0;
        const fill = c === 0 ? '#0f172a' : c === 1 ? '#065f46' : c === 2 ? '#059669' : '#34d399';
        cells += `<rect x="${w * (cell + gap)}" y="${d * (cell + gap)}" width="${cell}" height="${cell}" rx="2" fill="${fill}">` +
          `<title>${ds}: ${c}</title></rect>`;
      }
    }
    const W = 12 * (cell + gap) - gap, H = 7 * (cell + gap) - gap;
    return `<svg viewBox="0 0 ${W} ${H}" class="w-full max-w-xs h-auto">${cells}</svg>`;
  }

  function seasonBars(pos) {
    const groups = {};
    posMatches(pos).forEach(m => {
      const s = season(m.date);
      (groups[s] = groups[s] || []).push(m.rating);
    });
    const rows = Object.entries(groups)
      .map(([s, arr]) => ({ s, n: arr.length, avg: arr.reduce((a, b) => a + b, 0) / arr.length }))
      .sort((a, b) => a.s.localeCompare(b.s))
      .slice(-4);
    if (!rows.length) return noDataHtml();
    return rows.map(r => `
      <div class="space-y-1">
        <div class="flex justify-between text-xs font-mono"><span>${esc(r.s)} (${r.n}×)</span><span class="text-cyan-300">${r.avg.toFixed(1)}</span></div>
        <div class="h-2 bg-slate-950 border border-slate-800 rounded-sm overflow-hidden">
          <div class="h-full bg-gradient-to-r from-cyan-500 to-emerald-400" style="width:${(r.avg * 10).toFixed(0)}%"></div>
        </div>
      </div>`).join('');
  }

  // ==========================================
  // PLÁN NA 14 DNÍ + EXPORT PŘIPOMÍNEK (.ics)
  // ==========================================
  function newPlan() {
    const pos = appState.profile.position;
    const top = topMistakes(pos, 1)[0];
    if (!top) {
      showToast(tx('plan_none'));
      return;
    }
    ext.plan = { pos, mistake: top[0], start: today(), done: Array(PLAN_DAYS).fill(false) };
    if (saveExt()) renderExtensions();
  }

  function togglePlanDay(idx, checked) {
    if (!ext.plan || idx < 0 || idx >= PLAN_DAYS) return;
    ext.plan.done[idx] = !!checked;
    if (saveExt()) renderExtensions();
  }

  function planHtml() {
    const pos = appState.profile.position;
    if (!ext.plan) {
      const hasMistake = topMistakes(pos, 1).length > 0;
      return `
        <p class="text-xs text-slate-400 mb-2">${esc(tx(hasMistake ? 'plan_new' : 'plan_none'))}</p>
        ${hasMistake ? `<button type="button" data-ext="plan-new" class="py-2 px-3 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/60 text-emerald-200 text-xs font-mono uppercase">${esc(tx('plan_new'))}</button>` : ''}`;
    }
    const p = ext.plan;
    const doneCount = p.done.filter(Boolean).length;
    const days = p.done.map((d, i) => `
      <label class="flex items-center gap-1.5 p-1.5 rounded bg-slate-950 border border-cyan-500/20 text-[11px] font-mono cursor-pointer">
        <input type="checkbox" data-ext="plan-day" data-idx="${i}" ${d ? 'checked' : ''} class="accent-emerald-400">
        ${esc(formatDate(shiftDays(p.start, i)))}
      </label>`).join('');
    return `
      <div class="text-sm font-bold text-white mb-1">${esc(getMistakeLabel(p.pos, p.mistake))}</div>
      <p class="text-xs text-slate-300 leading-relaxed mb-3">${esc(getAdviceText(p.pos, p.mistake))}</p>
      <div class="grid grid-cols-4 sm:grid-cols-7 gap-1.5">${days}</div>
      <div class="flex flex-wrap items-center gap-2 mt-3">
        <span class="text-xs font-mono text-emerald-300 mr-auto">${esc(tx('plan_progress', { n: doneCount }))}</span>
        <button type="button" data-ext="plan-ics" class="py-1.5 px-3 rounded-lg bg-slate-900 hover:bg-slate-800 border border-cyan-500/30 text-cyan-300 text-[11px] font-mono uppercase">${esc(tx('ics'))}</button>
        <button type="button" data-ext="plan-reset" class="py-1.5 px-3 rounded-lg bg-slate-900 hover:bg-slate-800 border border-rose-500/30 text-rose-300 text-[11px] font-mono uppercase">${esc(tx('plan_reset'))}</button>
      </div>`;
  }

  function utcStamp() {
    return new Date().toISOString().replace(/[-:]/g, '').slice(0, 15) + 'Z';
  }

  function exportIcs() {
    if (!ext.plan) return;
    const p = ext.plan;
    const icsEsc = s => String(s).replace(/\\/g, '\\\\').replace(/([,;])/g, '\\$1').replace(/\n/g, '\\n');
    const label = getMistakeLabel(p.pos, p.mistake);
    const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//PitchPulse//EXT//CS', 'CALSCALE:GREGORIAN'];
    p.done.forEach((isDone, i) => {
      if (isDone) return;
      const day = shiftDays(p.start, i).replace(/-/g, '');
      lines.push(
        'BEGIN:VEVENT',
        `UID:pp-${p.start}-${i}-${p.pos}@pitchpulse`,
        `DTSTAMP:${utcStamp()}`,
        `DTSTART:${day}T180000`,
        `DTEND:${day}T183000`,
        `SUMMARY:${icsEsc(tx('ics_summary', { m: label }))}`,
        `DESCRIPTION:${icsEsc(getAdviceText(p.pos, p.mistake))}`,
        'END:VEVENT'
      );
    });
    lines.push('END:VCALENDAR');
    downloadFile(lines.join('\r\n'), `pitchpulse_plan_${today()}.ics`, 'text/calendar;charset=utf-8');
  }

  function downloadFile(content, filename, mime) {
    const blob = new Blob([content], { type: mime });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = filename;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }

  // ==========================================
  // RYCHLÝ ZÁZNAM (předvyplní formulář, uloží až uživatel)
  // ==========================================
  function quickLog() {
    if (!appState.profile) return openProfileModal();
    const pos = appState.profile.position;
    const last = posTrainings(pos)[0];
    switchTab('training');

    const typeSel = document.getElementById('tr-type');
    if (last && typeSel) typeSel.value = last.type;

    const rating = document.getElementById('tr-rating');
    if (rating) {
      rating.value = '7';
      const val = document.getElementById('tr-rating-val');
      if (val) val.innerText = '7 / 10';
    }
    const picked = new Set(last ? last.mistakes : []);
    document.querySelectorAll('input[name="tr-mistake"]').forEach(cb => { cb.checked = picked.has(cb.value); });
    const notes = document.getElementById('tr-notes');
    if (notes) notes.value = '';
    window.scrollTo({ top: 0, behavior: 'smooth' });
    showToast(tx('quick_toast'));
  }

  // ==========================================
  // IMPORT GPX (hodinky / Strava export)
  // ==========================================
  function haversine(a, b) {
    const R = 6371000, rad = Math.PI / 180;
    const dLat = (b.lat - a.lat) * rad, dLon = (b.lon - a.lon) * rad;
    const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLon / 2) ** 2;
    return 2 * R * Math.asin(Math.sqrt(h));
  }

  function parseGpx(text, filename) {
    const doc = new DOMParser().parseFromString(text, 'application/xml');
    if (doc.getElementsByTagName('parsererror').length) return null;

    const nodes = Array.from(doc.getElementsByTagNameNS('*', 'trkpt'));
    if (nodes.length < 2 || nodes.length > MAX_TRKPTS) return null;

    const pts = nodes.map(p => {
      const timeEl = p.getElementsByTagNameNS('*', 'time')[0];
      const hrEl = p.getElementsByTagNameNS('*', 'hr')[0];
      return {
        lat: Number(p.getAttribute('lat')),
        lon: Number(p.getAttribute('lon')),
        t: timeEl ? Date.parse(timeEl.textContent) : NaN,
        hr: hrEl ? Number(hrEl.textContent) : NaN
      };
    }).filter(p => Number.isFinite(p.lat) && Number.isFinite(p.lon));
    if (pts.length < 2) return null;

    let distM = 0, sprints = 0, maxKmh = 0, inSprint = false;
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1], b = pts[i];
      const d = haversine(a, b);
      const dt = (b.t - a.t) / 1000;
      if (Number.isFinite(dt) && dt >= 1 && dt <= 30) {
        const kmh = (d / 1000) / (dt / 3600);
        if (kmh > MAX_SPEED_KMH) continue;          // skok GPS, ignorovat
        maxKmh = Math.max(maxKmh, kmh);
        const sprinting = kmh >= SPRINT_KMH;
        if (sprinting && !inSprint) sprints++;
        inSprint = sprinting;
      }
      distM += d;
    }

    const times = pts.map(p => p.t).filter(Number.isFinite);
    const durationMin = times.length >= 2 ? (times[times.length - 1] - times[0]) / 60000 : 0;
    const hrs = pts.map(p => p.hr).filter(h => Number.isFinite(h) && h > 30 && h < 250);
    const avgHr = hrs.length ? hrs.reduce((s, h) => s + h, 0) / hrs.length : null;
    const maxHr = hrs.length ? Math.max(...hrs) : null;

    return sanitizeSession({
      id: Date.now(),
      date: times.length ? msToLocalDate(times[0]) : today(),
      name: (filename || 'GPS').replace(/\.gpx$/i, ''),
      durationMin,
      distanceKm: distM / 1000,
      maxKmh,
      sprints,
      avgHr,
      maxHr
    });
  }

  async function handleGpx(input) {
    const file = input.files && input.files[0];
    input.value = '';
    if (!file) return;
    if (file.size > MAX_FILE_BYTES) return showToast(tx('gpx_err'));

    let session = null;
    try {
      session = parseGpx(await file.text(), file.name);
    } catch (e) {
      session = null;
    }
    if (!session) return showToast(tx('gpx_err'));

    session.id = Math.max(Date.now(), ...ext.sessions.map(s => s.id)) + 1;
    ext.sessions.unshift(session);
    ext.sessions = ext.sessions.slice(0, MAX_SESSIONS);
    if (saveExt()) {
      renderExtensions();
      showToast(tx('gpx_ok'));
    }
  }

  function sessionsHtml() {
    const list = [...ext.sessions].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 5);
    if (!list.length) return `<p class="text-xs text-slate-400">${esc(tx('sessions_none'))}</p>`;
    return list.map(s => `
      <div class="flex items-center justify-between gap-2 p-2.5 rounded bg-slate-950/80 border border-cyan-500/15 text-xs font-mono">
        <span class="text-cyan-300 truncate">${esc(formatDate(s.date))} · ${esc(s.name)}</span>
        <span class="text-slate-300 shrink-0">${s.distanceKm} km · ${s.durationMin} min · ${s.sprints} ${esc(tx('sprints'))}${s.maxHr ? ` · ${s.maxHr} bpm` : ''}</span>
        <button type="button" data-ext="session-del" data-id="${Number(s.id)}" class="text-slate-500 hover:text-rose-400 px-1" aria-label="delete">×</button>
      </div>`).join('');
  }

  // ==========================================
  // SLOUČENÍ ZÁLOHY (sync souborem bez serveru)
  // ==========================================
  async function handleMerge(input) {
    const file = input.files && input.files[0];
    input.value = '';
    if (!file) return;
    if (file.size > MAX_FILE_BYTES) return showToast(t('toast_restore_err'));

    let parsed;
    try {
      parsed = JSON.parse(await file.text());
    } catch (e) {
      return showToast(t('toast_restore_err'));
    }
    const check = validateBackupPayload(parsed);
    if (!check.ok) return showToast(t(check.reason));

    showConfirmDialog(
      tx('merge_title'),
      tx('merge_body'),
      () => {
        const added = mergeData(check.data, parsed.ext && typeof parsed.ext === 'object' ? parsed.ext : {});
        if (added < 0) return;
        renderExtensions();
        showToast(added > 0 ? tx('merge_done', { n: added }) : tx('merge_none'));
      }
    );
  }

  function mergeData(incoming, rawExt) {
    const sig = o => JSON.stringify(Object.keys(o).filter(k => k !== 'id').sort().map(k => [k, o[k]]));
    const idMap = {};
    let added = 0;

    const ok = commitChange(() => {
      ['trainings', 'gymLogs', 'matches'].forEach(key => {
        incoming[key].forEach(item => {
          const s = sig(item);
          const local = appState[key].find(x => sig(x) === s);
          if (local) {
            idMap[item.id] = local.id;
            return;
          }
          const copy = { ...item, id: createId() };
          appState[key].push(copy);
          idMap[item.id] = copy.id;
          added++;
        });
      });
    });
    if (!ok) return -1;

    const sSig = s => `${s.date}|${s.durationMin}|${s.distanceKm}`;
    const haveS = new Set(ext.sessions.map(sSig));
    let nextId = Math.max(Date.now(), ...ext.sessions.map(s => s.id)) + 1;
    (Array.isArray(rawExt.sessions) ? rawExt.sessions : []).forEach(raw => {
      const s = sanitizeSession(raw);
      if (!s || haveS.has(sSig(s))) return;
      haveS.add(sSig(s));
      ext.sessions.push({ ...s, id: nextId++ });
    });
    ext.sessions = ext.sessions.slice(0, MAX_SESSIONS);

    Object.entries(rawExt.matchMeta || {}).forEach(([oldId, meta]) => {
      const newId = idMap[oldId];
      if (newId === undefined || ext.matchMeta[newId]) return;
      const clean = sanitizeMeta(meta);
      if (clean) ext.matchMeta[newId] = clean;
    });

    saveExt();
    return added;
  }

  // Export zálohy rozšíříme o data modulu. Obnova (importBackup) je přepíše jen jádrem,
  // data modulu se slučují přes "Sloučit zálohu".
  window.exportBackup = function () {
    const payload = { ...appState, ext: { sessions: ext.sessions, matchMeta: ext.matchMeta } };
    downloadFile(JSON.stringify(payload, null, 2), `pitchpulse_backup_${today()}.json`, 'application/json');
    showToast(t('toast_export'));
  };

  // ==========================================
  // DOPLNĚNÍ ZÁPASU (soutěž, domácí/venku, povrch, metriky)
  // ==========================================
  function metaOptions(prefix, values, current) {
    return `<option value="">—</option>` + values.map(v =>
      `<option value="${v}" ${current === v ? 'selected' : ''}>${esc(tx(prefix + v))}</option>`).join('');
  }

  function buildMetaForm(host) {
    const numInput = (id, step, max) =>
      `<input type="number" id="${id}" min="0" max="${max}" step="${step}" class="w-full cyber-input rounded-lg px-3 py-2 font-mono">`;
    const label = (text) => `<label class="block text-xs font-mono uppercase text-cyan-300/80 mb-1">${esc(text)}</label>`;
    host.innerHTML = `
      <h3 class="font-display text-sm font-bold text-white uppercase tracking-wider">${esc(tx('meta_title'))}</h3>
      <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div class="sm:col-span-2">${label(tx('meta_pick'))}<select id="pp-meta-match" class="w-full cyber-input rounded-lg px-3 py-2"></select></div>
        <div>${label(tx('meta_comp'))}<select id="pp-meta-comp" class="w-full cyber-input rounded-lg px-3 py-2">${metaOptions('comp_', ['league', 'cup', 'friendly', 'other'], null)}</select></div>
        <div>${label(tx('meta_venue'))}<select id="pp-meta-venue" class="w-full cyber-input rounded-lg px-3 py-2">${metaOptions('venue_', ['home', 'away'], null)}</select></div>
        <div>${label(tx('meta_surface'))}<select id="pp-meta-surface" class="w-full cyber-input rounded-lg px-3 py-2">${metaOptions('surf_', ['grass', 'artificial', 'indoor'], null)}</select></div>
        <div>${label(tx('meta_fatigue'))}<select id="pp-meta-fatigue" class="w-full cyber-input rounded-lg px-3 py-2"><option value="">—</option>${[1, 2, 3, 4, 5].map(v => `<option value="${v}">${v}</option>`).join('')}</select></div>
        <div>${label(tx('meta_pass'))}${numInput('pp-meta-pass', 1, 100)}</div>
        <div>${label(tx('meta_duels'))}${numInput('pp-meta-duels', 1, 100)}</div>
        <div>${label(tx('meta_xg'))}${numInput('pp-meta-xg', 0.01, 10)}</div>
        <div class="sm:col-span-2">${label(tx('meta_note'))}<input type="text" id="pp-meta-note" maxlength="300" class="w-full cyber-input rounded-lg px-3 py-2"></div>
      </div>
      <button type="button" data-ext="meta-save" class="w-full bg-cyan-500/20 hover:bg-cyan-500/30 border border-cyan-400 text-cyan-300 font-display text-xs font-bold uppercase tracking-widest py-2.5 px-4 rounded-lg transition">${esc(tx('meta_save'))}</button>
      <div id="pp-meta-recent" class="space-y-1.5 pt-1"></div>`;
  }

  function fillMetaForm(id) {
    const m = ext.matchMeta[id] || {};
    const set = (elId, v) => { const el = document.getElementById(elId); if (el) el.value = v ?? ''; };
    set('pp-meta-comp', m.comp);
    set('pp-meta-venue', m.venue);
    set('pp-meta-surface', m.surface);
    set('pp-meta-fatigue', m.fatigue);
    set('pp-meta-pass', m.passAcc);
    set('pp-meta-duels', m.duelsWon);
    set('pp-meta-xg', m.xg);
    set('pp-meta-note', m.note);
  }

  function saveMeta() {
    const id = Number(document.getElementById('pp-meta-match')?.value);
    if (!appState.matches.some(m => m.id === id)) return;
    const val = elId => document.getElementById(elId)?.value ?? '';
    const meta = sanitizeMeta({
      comp: val('pp-meta-comp'),
      venue: val('pp-meta-venue'),
      surface: val('pp-meta-surface'),
      fatigue: val('pp-meta-fatigue'),
      passAcc: val('pp-meta-pass'),
      duelsWon: val('pp-meta-duels'),
      xg: val('pp-meta-xg'),
      note: val('pp-meta-note').trim()
    });
    if (meta) ext.matchMeta[id] = meta;
    else delete ext.matchMeta[id];
    if (saveExt()) {
      renderExtensions();
      showToast(tx('meta_saved'));
    }
  }

  function renderMatchMeta() {
    const host = document.getElementById('pp-ext-matches');
    if (!host) return;
    if (host.dataset.lang !== currentLang) {
      buildMetaForm(host);
      host.dataset.lang = currentLang;
      const sel = document.getElementById('pp-meta-match');
      sel.innerHTML = appState.matches.slice(0, 30).map(m =>
        `<option value="${m.id}">${esc(formatDate(m.date))} · ${esc(m.opponent)}</option>`).join('');
      if (sel.options.length) fillMetaForm(Number(sel.value));
    } else {
      const sel = document.getElementById('pp-meta-match');
      const prev = sel.value;
      sel.innerHTML = appState.matches.slice(0, 30).map(m =>
        `<option value="${m.id}">${esc(formatDate(m.date))} · ${esc(m.opponent)}</option>`).join('');
      if (prev && sel.querySelector(`option[value="${prev}"]`)) sel.value = prev;
    }

    const recent = appState.matches.filter(m => ext.matchMeta[m.id]).slice(0, 5).map(m => {
      const x = ext.matchMeta[m.id];
      const bits = [];
      if (x.comp) bits.push(tx('comp_' + x.comp));
      if (x.venue) bits.push(tx('venue_' + x.venue));
      if (x.passAcc !== null) bits.push(`${x.passAcc} %`);
      if (x.duelsWon !== null) bits.push(`${tx('meta_duels')}: ${x.duelsWon} %`);
      if (x.xg !== null) bits.push(`xG ${x.xg}`);
      if (x.fatigue) bits.push(`${tx('meta_fatigue')}: ${x.fatigue}`);
      return `<div class="text-xs font-mono text-slate-300 break-words">${esc(formatDate(m.date))} · ${esc(m.opponent)} — ${esc(bits.join(' · ') || '–')}</div>`;
    });
    const box = document.getElementById('pp-meta-recent');
    if (box) box.innerHTML = recent.length
      ? `<div class="text-[11px] font-mono uppercase text-cyan-300/70 mb-1">${esc(tx('meta_recent'))}</div>${recent.join('')}`
      : `<p class="text-xs text-slate-500">${esc(tx('meta_none'))}</p>`;
  }

  // ==========================================
  // REPORT PRO TRENÉRA (samostatné HTML, tisk do PDF)
  // ==========================================
  function exportReport() {
    const p = appState.profile;
    const pos = p.position;
    const trs = posTrainings(pos);
    const ms = posMatches(pos);
    const avg = arr => arr.length ? (arr.reduce((a, b) => a + b, 0) / arr.length).toFixed(1) : '–';
    const passArr = ms.map(m => ext.matchMeta[m.id]?.passAcc).filter(v => Number.isFinite(v));
    const top = topMistakes(pos, 5);

    const rowsTop = top.length
      ? top.map(([m, c]) => `<tr><td>${esc(getMistakeLabel(pos, m))}</td><td>${c}×</td><td>${esc(getAdviceText(pos, m))}</td></tr>`).join('')
      : `<tr><td colspan="3">${esc(tx('no_data'))}</td></tr>`;
    const rowsM = ms.slice(0, 10).map(m => {
      const x = ext.matchMeta[m.id] || {};
      return `<tr><td>${esc(formatDate(m.date))}</td><td>${esc(m.opponent)}</td><td>${m.minutes}'</td>` +
        `<td>${m.goals} / ${m.assists}</td><td>${m.rating}</td><td>${x.passAcc ?? '–'}</td><td>${x.fatigue ?? '–'}</td></tr>`;
    }).join('') || `<tr><td colspan="7">${esc(tx('no_data'))}</td></tr>`;
    const rowsT = trs.slice(0, 10).map(tr =>
      `<tr><td>${esc(formatDate(tr.date))}</td><td>${esc(translateStoredType(tr.type))}</td><td>${tr.rating}</td>` +
      `<td>${esc(tr.mistakes.map(m => getMistakeLabel(pos, m)).join('; ') || '–')}</td><td>${esc(tr.notes)}</td></tr>`
    ).join('') || `<tr><td colspan="5">${esc(tx('no_data'))}</td></tr>`;

    const html = `<!doctype html>
<html lang="${esc(currentLang)}" dir="${currentLang === 'ar' ? 'rtl' : 'ltr'}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(p.name)} – PitchPulse</title>
<style>
  body { font-family: system-ui, -apple-system, Segoe UI, sans-serif; color: #111; max-width: 820px; margin: 24px auto; padding: 0 16px; }
  h1 { font-size: 22px; margin: 0 0 4px; }
  h2 { font-size: 15px; margin: 22px 0 8px; border-bottom: 2px solid #111; padding-bottom: 4px; }
  .meta { font-size: 13px; color: #444; }
  .summary { display: grid; grid-template-columns: repeat(4, 1fr); gap: 8px; margin-top: 12px; }
  .summary div { border: 1px solid #ccc; padding: 8px; font-size: 12px; }
  .summary b { display: block; font-size: 18px; }
  table { border-collapse: collapse; width: 100%; font-size: 12px; }
  td, th { border: 1px solid #ccc; padding: 6px; text-align: left; vertical-align: top; }
  th { background: #f2f2f2; }
  footer { margin-top: 24px; font-size: 11px; color: #666; }
  button { margin-top: 12px; padding: 6px 12px; }
  @media print { .noprint { display: none; } }
</style>
</head>
<body>
<h1>${esc(p.name)}</h1>
<div class="meta">${esc(getPosName(pos))} · ${esc(getLevelShort(p.level))} · ${esc(formatDate(today()))}</div>

<h2>${esc(tx('rep_summary'))}</h2>
<div class="summary">
  <div>${esc(t('card_trainings'))}<b>${trs.length}</b></div>
  <div>${esc(t('stat_mga'))}<b>${ms.length}</b></div>
  <div>${esc(t('lbl_avg_rating_short'))}<b>${avg(ms.map(m => m.rating))}</b></div>
  <div>${esc(tx('pass_acc'))}<b>${passArr.length ? avg(passArr) + ' %' : '–'}</b></div>
</div>

<h2>${esc(tx('rep_top'))}</h2>
<table><tr><th>${esc(tx('rep_top'))}</th><th>#</th><th>→</th></tr>${rowsTop}</table>

<h2>${esc(tx('rep_matches'))}</h2>
<table><tr><th>${esc(t('lbl_date'))}</th><th>${esc(t('lbl_m_opp'))}</th><th>${esc(t('lbl_m_min'))}</th><th>G / A</th><th>${esc(t('lbl_rating_word'))}</th><th>%</th><th>${esc(tx('meta_fatigue'))}</th></tr>${rowsM}</table>

<h2>${esc(tx('rep_trainings'))}</h2>
<table><tr><th>${esc(t('lbl_date'))}</th><th>${esc(t('lbl_tr_type'))}</th><th>${esc(t('lbl_index_short'))}</th><th>${esc(t('lbl_mistakes'))}</th><th>${esc(t('lbl_tr_notes'))}</th></tr>${rowsT}</table>

<footer>${esc(tx('rep_footer'))} · ${esc(tx('rep_gen'))}: ${esc(new Date().toLocaleString(currentLang === 'en' ? 'en-GB' : 'cs-CZ'))}</footer>
<button class="noprint" onclick="window.print()">${esc(tx('rep_print'))}</button>
</body>
</html>`;

    downloadFile(html, `pitchpulse_report_${p.name.replace(/[^\w-]+/g, '_')}_${today()}.html`, 'text/html;charset=utf-8');
  }

  // ==========================================
  // DASHBOARD: série, cíl, odznaky, grafy, plán, nástroje
  // ==========================================
  function badgesHtml() {
    return badgeList().map(b => `
      <span class="px-2 py-1 rounded border text-[11px] font-mono font-bold ${b.ok
        ? 'bg-emerald-500/15 border-emerald-400/40 text-emerald-300'
        : 'bg-slate-950 border-slate-700 text-slate-500'}" title="${b.ok ? '' : esc(tx('locked'))}">
        ${b.ok ? '★' : '🔒'} ${esc(tx('b_' + b.k))}
      </span>`).join('');
  }

  function renderDashboard() {
    const host = document.getElementById('pp-ext-dashboard');
    if (!host) return;
    const pos = appState.profile.position;
    const counts = activityCounts();
    const streak = streakWeeks(counts);
    const doneWeek = thisWeekCount(counts);
    const goal = ext.weeklyGoal;
    const goalPct = Math.min(100, Math.round(doneWeek / goal * 100));
    const idxValues = posTrainings(pos).slice(0, 20).reverse().map(tr => tr.rating);
    const passArr = posMatches(pos).map(m => ext.matchMeta[m.id]?.passAcc).filter(v => Number.isFinite(v));
    const goalOptions = [1, 2, 3, 4, 5, 6, 7].map(v =>
      `<option value="${v}" ${v === goal ? 'selected' : ''}>${v}×</option>`).join('');

    host.innerHTML = `
      <div class="hud-panel rounded-xl p-5 sm:p-6 space-y-5">
        <h3 class="font-display text-sm font-bold text-white uppercase tracking-wider">${esc(tx('dash_title'))}</h3>

        <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div class="p-4 rounded-lg bg-slate-950/80 border border-emerald-500/30">
            <div class="text-[11px] font-mono uppercase text-emerald-300/80">${esc(tx('streak'))}</div>
            <div class="font-display text-2xl font-bold text-white neon-text-emerald">${streak}
              <span class="text-xs font-mono text-emerald-300">${esc(tx('streak_unit'))}</span></div>
          </div>
          <div class="p-4 rounded-lg bg-slate-950/80 border border-cyan-500/30 space-y-2">
            <div class="text-[11px] font-mono uppercase text-cyan-300/80">${esc(tx('goal'))}</div>
            <div class="flex items-center gap-3 flex-wrap">
              <select data-ext="goal" class="cyber-input rounded-lg px-2 py-1 text-xs font-mono">${goalOptions}</select>
              <span class="text-xs font-mono text-slate-200">${esc(tx('goal_progress', { n: doneWeek, g: goal }))}</span>
            </div>
            <div class="w-full bg-slate-950 border border-slate-800 rounded-sm h-2 overflow-hidden">
              <div class="h-full bg-emerald-400" style="width:${goalPct}%"></div>
            </div>
          </div>
        </div>

        <div class="flex flex-wrap gap-2">${badgesHtml()}</div>

        <div class="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div class="p-4 rounded-lg bg-slate-950/70 border border-cyan-500/20">
            <div class="text-[11px] font-mono uppercase text-cyan-300/80 mb-2">${esc(tx('trend_idx'))}</div>
            ${lineSvg(idxValues)}
            ${passArr.length ? `<div class="text-xs font-mono text-emerald-300 mt-2">${esc(tx('pass_acc'))}: ${(passArr.reduce((a, b) => a + b, 0) / passArr.length).toFixed(0)} %</div>` : ''}
          </div>
          <div class="p-4 rounded-lg bg-slate-950/70 border border-cyan-500/20">
            <div class="text-[11px] font-mono uppercase text-cyan-300/80 mb-2">${esc(tx('radar'))}</div>
            ${radarSvg(pos)}
          </div>
        </div>

        <div class="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div class="p-4 rounded-lg bg-slate-950/70 border border-cyan-500/20">
            <div class="text-[11px] font-mono uppercase text-cyan-300/80 mb-2">${esc(tx('heat'))}</div>
            ${heatSvg(counts)}
          </div>
          <div class="p-4 rounded-lg bg-slate-950/70 border border-cyan-500/20 space-y-3">
            <div class="text-[11px] font-mono uppercase text-cyan-300/80">${esc(tx('seasons'))}</div>
            ${seasonBars(pos)}
          </div>
        </div>

        <div class="p-4 rounded-lg bg-slate-950/70 border border-emerald-500/25 space-y-3">
          <div class="text-[11px] font-mono uppercase text-emerald-300/80">${esc(tx('plan'))}</div>
          ${planHtml()}
        </div>

        <div class="space-y-2">
          <div class="text-[11px] font-mono uppercase text-cyan-300/80">${esc(tx('sessions'))}</div>
          ${sessionsHtml()}
        </div>

        <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
          <button type="button" data-ext="quick" class="py-2.5 px-3 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/60 text-emerald-200 text-xs font-mono uppercase">${esc(tx('quick'))}</button>
          <button type="button" data-ext="gpx" class="py-2.5 px-3 rounded-lg bg-slate-900 hover:bg-slate-800 border border-cyan-500/30 text-cyan-300 text-xs font-mono uppercase">${esc(tx('gpx'))}</button>
          <button type="button" data-ext="merge" class="py-2.5 px-3 rounded-lg bg-slate-900 hover:bg-slate-800 border border-emerald-500/40 text-emerald-300 text-xs font-mono uppercase">${esc(tx('merge'))}</button>
          <button type="button" data-ext="report" class="py-2.5 px-3 rounded-lg bg-slate-900 hover:bg-slate-800 border border-amber-500/40 text-amber-300 text-xs font-mono uppercase">${esc(tx('report'))}</button>
        </div>
        <p class="text-[11px] font-mono text-slate-500">${esc(tx('quick_hint'))}</p>
      </div>`;
  }

  // ==========================================
  // KONTEJNERY, RENDER A UDÁLOSTI
  // ==========================================
  function ensureContainers() {
    const log = document.getElementById('recent-activity-list');
    if (log && !document.getElementById('pp-ext-dashboard')) {
      const anchor = log.closest('.hud-panel');
      if (anchor && anchor.parentElement) {
        const sec = document.createElement('section');
        sec.id = 'pp-ext-dashboard';
        sec.className = 'space-y-6';
        anchor.parentElement.insertBefore(sec, anchor);
      }
    }

    const matchList = document.getElementById('match-history-list');
    if (matchList && !document.getElementById('pp-ext-matches')) {
      const host = document.createElement('div');
      host.id = 'pp-ext-matches';
      host.className = 'hud-panel rounded-xl p-4 sm:p-5 space-y-3';
      matchList.parentElement.insertBefore(host, matchList);
    }

    if (!document.getElementById('pp-ext-gpx-input')) {
      const gpx = document.createElement('input');
      gpx.type = 'file';
      gpx.id = 'pp-ext-gpx-input';
      gpx.accept = '.gpx,application/gpx+xml';
      gpx.className = 'hidden';
      document.body.appendChild(gpx);

      const merge = document.createElement('input');
      merge.type = 'file';
      merge.id = 'pp-ext-merge-input';
      merge.accept = '.json,application/json';
      merge.className = 'hidden';
      document.body.appendChild(merge);
    }
  }

  function renderExtensions() {
    if (!appState || !appState.profile) return;
    try {
      ensureContainers();
      renderDashboard();
      renderMatchMeta();
    } catch (err) {
      console.warn('[PitchPulse Extensions] render přeskočen:', err);
    }
  }

  document.addEventListener('click', (e) => {
    const el = e.target.closest ? e.target.closest('[data-ext]') : null;
    if (!el) return;
    switch (el.dataset.ext) {
      case 'quick': return quickLog();
      case 'plan-new': return newPlan();
      case 'plan-ics': return exportIcs();
      case 'plan-reset':
        return showConfirmDialog(tx('plan_reset_title'), tx('plan_reset_body'), () => {
          ext.plan = null;
          if (saveExt()) renderExtensions();
        });
      case 'gpx': return document.getElementById('pp-ext-gpx-input')?.click();
      case 'merge': return document.getElementById('pp-ext-merge-input')?.click();
      case 'report': return exportReport();
      case 'meta-save': return saveMeta();
      case 'session-del': {
        const id = Number(el.dataset.id);
        return showConfirmDialog(tx('del_title'), tx('del_body'), () => {
          ext.sessions = ext.sessions.filter(s => s.id !== id);
          if (saveExt()) renderExtensions();
        });
      }
      default: return;
    }
  });

  document.addEventListener('change', (e) => {
    const el = e.target;
    if (!el) return;
    if (el.dataset && el.dataset.ext === 'plan-day') return togglePlanDay(Number(el.dataset.idx), el.checked);
    if (el.dataset && el.dataset.ext === 'goal') {
      ext.weeklyGoal = Math.min(7, Math.max(1, Number(el.value) || 2));
      if (saveExt()) renderExtensions();
      return;
    }
    if (el.id === 'pp-meta-match') return fillMetaForm(Number(el.value));
    if (el.id === 'pp-ext-gpx-input') return handleGpx(el);
    if (el.id === 'pp-ext-merge-input') return handleMerge(el);
  });

  // Zapojení do renderAll (stejný vzor jako pitchpulse-enhancements.js)
  if (typeof window.renderAll === 'function') {
    const originalRenderAll = window.renderAll;
    window.renderAll = function () {
      const res = originalRenderAll.apply(this, arguments);
      renderExtensions();
      return res;
    };
  }
})();
