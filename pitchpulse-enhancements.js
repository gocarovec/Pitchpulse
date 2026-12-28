/**
 * PitchPulse HUD v4.2 - Přídavný rozšiřující modul
 * ------------------------------------------------------------------
 * Tento soubor se připojuje na konec index.html před </body> pomocí:
 * <script src="./pitchpulse-enhancements.js"></script>
 *
 * Obsahuje:
 * 1. Automatickou opravu směrových RTL tříd (border-s-2, pe-2, pe-1)
 * 2. Výpočet aktivní série (Streak) a odznaků za milníky na HUDu
 * 3. Mini SVG graf vývoje váhy / času přímo v záložce Bio-Fitko
 * 4. Bezpečný wrapper, který nezpůsobí pád při chybějících elementech
 */

(function initPitchPulseEnhancements() {
    'use strict';

    /**
     * Bezpečně převede textovou hodnotu z Bio-Fitka (např. "110 kg", "4.15 s", "48 cm")
     * na číslo pro vykreslení v grafu.
     */
    function parseNumericValue(str) {
        if (typeof str !== 'string') return null;
        const normalized = str.replace(',', '.');
        const match = normalized.match(/-?\d+(\.\d+)?/);
        return match ? parseFloat(match[0]) : null;
    }

    /**
     * Opraví fyzické Tailwind třídy na logické RTL třídy za běhu.
     */
    function applyRtlAndTextFixes() {
        try {
            // Oprava scrollovacího seznamu checkboxů
            const cbBox = document.getElementById('position-mistakes-checkboxes');
            if (cbBox && cbBox.classList.contains('pr-1')) {
                cbBox.classList.remove('pr-1');
                cbBox.classList.add('pe-1');
            }

            // Oprava rámečku u direktivy trenéra
            const coachCards = document.querySelectorAll('#coach-analysis-container .border-l-2');
            coachCards.forEach(el => {
                el.classList.remove('border-l-2', 'border-l-emerald-400');
                el.classList.add('border-s-2', 'border-s-emerald-400');
            });

            // Oprava odsazení u názvů chyb v radaru
            const radarLabels = document.querySelectorAll('#mistakes-chart-container .pr-2');
            radarLabels.forEach(el => {
                el.classList.remove('pr-2');
                el.classList.add('pe-2');
            });
        } catch (err) {
            console.warn('[PitchPulse Enhancements] RTL patch přeskočen:', err);
        }
    }

    /**
     * Vykreslí lištu s aktivní sérií (Streak) a odznaky za milníky do hlavního HUDu.
     */
    function renderStreakBar() {
        try {
            const container = document.getElementById('streak-milestones-bar');
            if (!container || typeof appState === 'undefined' || !appState) return;

            const trainings = Array.isArray(appState.trainings) ? appState.trainings : [];
            const matches = Array.isArray(appState.matches) ? appState.matches : [];
            const gymLogs = Array.isArray(appState.gymLogs) ? appState.gymLogs : [];

            const allDates = new Set([
                ...trainings.map(x => x.date),
                ...matches.map(x => x.date),
                ...gymLogs.map(x => x.date)
            ]);

            // Výpočet unikátních týdnů aktivity
            const activeWeeks = new Set();
            allDates.forEach(dateStr => {
                if (!dateStr) return;
                const d = new Date(dateStr + 'T00:00:00');
                if (Number.isNaN(d.getTime())) return;
                const start = new Date(d.getFullYear(), 0, 1);
                const week = Math.ceil(((d - start) / 86400000 + start.getDay() + 1) / 7);
                activeWeeks.add(`${d.getFullYear()}-W${week}`);
            });

            const trCount = trainings.length;
            const totalMins = matches.reduce((sum, m) => sum + (Number(m.minutes) || 0), 0);

            const badges = [
                `<span class="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-500/15 border border-emerald-400/40 text-emerald-300 text-[10px] font-mono font-bold">🔥 ${activeWeeks.size} TÝDNŮ AKTIVITY</span>`
            ];

            if (trCount >= 50) {
                badges.push(`<span class="px-2 py-0.5 rounded bg-purple-500/15 border border-purple-400/40 text-purple-300 text-[10px] font-mono font-bold">★ 50+ TRÉNINKŮ</span>`);
            } else if (trCount >= 25) {
                badges.push(`<span class="px-2 py-0.5 rounded bg-cyan-500/15 border border-cyan-400/40 text-cyan-300 text-[10px] font-mono font-bold">★ 25+ TRÉNINKŮ</span>`);
            } else if (trCount >= 10) {
                badges.push(`<span class="px-2 py-0.5 rounded bg-amber-500/15 border border-amber-400/40 text-amber-300 text-[10px] font-mono font-bold">★ 10+ TRÉNINKŮ</span>`);
            }

            if (totalMins >= 1000) {
                badges.push(`<span class="px-2 py-0.5 rounded bg-emerald-500/15 border border-emerald-400/40 text-emerald-300 text-[10px] font-mono font-bold">⏱ 1000'+ MIN</span>`);
            } else if (totalMins >= 500) {
                badges.push(`<span class="px-2 py-0.5 rounded bg-cyan-500/15 border border-cyan-400/40 text-cyan-300 text-[10px] font-mono font-bold">⏱ 500'+ MIN</span>`);
            }

            container.innerHTML = badges.join('');
        } catch (err) {
            console.warn('[PitchPulse Enhancements] Streak bar přeskočen:', err);
        }
    }

    /**
     * Přidá podporu němčiny (DE) do přepínače jazyků i do objektů UI_STRINGS / OPTIONS_I18N.
     */
    function injectGermanLanguage() {
        try {
            // 1. Přidání volby "DE" do všech <select> přepínačů jazyka
            const langSelects = document.querySelectorAll('#lang-select, #welcome-lang-select, select[onchange*="setLanguage"]');
            langSelects.forEach(sel => {
                if (!sel.querySelector('option[value="de"]')) {
                    const opt = document.createElement('option');
                    opt.value = 'de';
                    opt.textContent = 'DE';
                    sel.appendChild(opt);
                }
            });

            // 2. Doplnění základního německého slovníku do UI_STRINGS, pokud ještě neexistuje
            if (typeof UI_STRINGS !== 'undefined' && UI_STRINGS && !UI_STRINGS.de) {
                UI_STRINGS.de = Object.assign({}, UI_STRINGS.en || {}, {
                    nav_hud: 'HUD & Trainer',
                    nav_training: 'Training',
                    nav_gym: 'Bio-Gym',
                    nav_matches: 'Spiele',
                    btn_profile: 'Profil',
                    btn_demo: 'Demo-Daten (ST)',
                    btn_install: 'Installieren',
                    btn_enter: 'AUF DEN PLATZ',
                    btn_about: 'ÜBER DIE APP & TUTORIAL',
                    tr_form_title: 'Trainingseinheit erfassen',
                    gym_form_title: 'Bio-Gym & Athletikwerte',
                    m_form_title: 'Spiel-Telemetrie',
                    lbl_rating: 'BEWERTUNG',
                    lbl_min: 'MIN',
                    tut_prev: '← Zurück',
                    tut_next: 'Nächster Schritt →',
                    tut_finish: 'Fertig'
                });
            }

            // 3. Překlad tlačítka přídavného modulu podle aktivního jazyka
            if (typeof currentLang !== 'undefined' && currentLang === 'de') {
                const bar = document.getElementById('streak-milestones-bar');
                if (bar) {
                    bar.innerHTML = bar.innerHTML
                        .replace(/TÝDNŮ AKTIVITY/g, 'AKTIVE WOCHEN')
                        .replace(/TRÉNINKŮ/g, 'TRAININGS');
                }
            }
        } catch (err) {
            console.warn('[PitchPulse Enhancements] DE jazyk přeskočen:', err);
        }
    }

    /**
     * Vykreslí mini SVG graf pro cviky v Bio-Fitku, které mají alespoň 2 číselné záznamy.
     */
    function renderGymProgressCharts() {
        try {
            const historyList = document.getElementById('gym-history-list');
            if (!historyList || typeof appState === 'undefined' || !Array.isArray(appState.gymLogs)) return;

            let chartBox = document.getElementById('pp-gym-trend-box');
            if (!chartBox) {
                chartBox = document.createElement('div');
                chartBox.id = 'pp-gym-trend-box';
                chartBox.className = 'hud-panel rounded-xl p-4 mb-4 space-y-3 border border-amber-400/30';
                historyList.parentElement.insertBefore(chartBox, historyList);
            }

            // Seskupení numerických záznamů podle názvu cviku
            const groups = {};
            appState.gymLogs.forEach(log => {
                const name = (log.exercise || '').trim();
                const num = parseNumericValue(log.value);
                if (!name || num === null) return;
                if (!groups[name]) groups[name] = [];
                groups[name].push({ date: log.date, num, raw: log.value });
            });

            const eligible = Object.entries(groups).filter(([, list]) => list.length >= 2);
            if (eligible.length === 0) {
                chartBox.classList.add('hidden');
                return;
            }

            chartBox.classList.remove('hidden');
            const cardsHtml = eligible.slice(0, 3).map(([exerciseName, list]) => {
                const sorted = list.slice().sort((a, b) => (a.date || '').localeCompare(b.date || ''));
                const values = sorted.map(p => p.num);
                const min = Math.min(...values);
                const max = Math.max(...values);
                const span = max - min || 1;
                const w = 180;
                const h = 36;
                const pts = sorted.map((p, idx) => {
                    const x = sorted.length === 1 ? w / 2 : (idx / (sorted.length - 1)) * (w - 8) + 4;
                    const y = h - 6 - ((p.num - min) / span) * (h - 12);
                    return `${x.toFixed(1)},${y.toFixed(1)}`;
                }).join(' ');
                const lastRaw = sorted[sorted.length - 1].raw;
                return `
                    <div class="bg-slate-950/80 border border-amber-500/20 rounded-lg p-2.5 flex items-center justify-between gap-3">
                        <div class="min-w-0">
                            <div class="text-xs font-bold text-white truncate">${exerciseName.replace(/</g, '&lt;')}</div>
                            <div class="text-[10px] font-mono text-amber-300">Poslední: ${lastRaw.replace(/</g, '&lt;')} (${sorted.length}×)</div>
                        </div>
                        <svg viewBox="0 0 ${w} ${h}" class="w-32 h-9 shrink-0 overflow-visible" dir="ltr">
                            <polyline fill="none" stroke="#ffae00" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" points="${pts}" />
                        </svg>
                    </div>
                `;
            }).join('');

            chartBox.innerHTML = `
                <div class="flex items-center justify-between">
                    <span class="font-display text-xs font-bold uppercase tracking-wider text-amber-300">📈 Trend Vývoje (Bio-Fitko)</span>
                    <span class="text-[10px] font-mono text-slate-400">Automatický SVG graf</span>
                </div>
                <div class="grid grid-cols-1 gap-2">${cardsHtml}</div>
            `;
        } catch (err) {
            console.warn('[PitchPulse Enhancements] Gym graf přeskočen:', err);
        }
    }

    /**
     * Spustí všechny přídavné úpravy a napojí se na funkci renderAll, pokud existuje.
     */
    function runAllEnhancements() {
        applyRtlAndTextFixes();
        injectGermanLanguage();
        renderStreakBar();
        renderGymProgressCharts();
    }

    // Spuštění po načtení DOM
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', runAllEnhancements);
    } else {
        setTimeout(runAllEnhancements, 50);
    }

    // Automatické překreslení při změně dat v hlavní aplikaci
    if (typeof window.renderAll === 'function') {
        const originalRenderAll = window.renderAll;
        window.renderAll = function () {
            const res = originalRenderAll.apply(this, arguments);
            runAllEnhancements();
            return res;
        };
    }
})();