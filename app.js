let cases = [];
let filteredCases = [];
let selectedCase = null;
let selectedTab = 'overview';
let quizState = null;
let gameState = null;
let introDone = false;
let initialCaseId = null;

let audioContext = null;
let introSoundPlayed = false;

function playGameStartSound(force = false) {
  if (introSoundPlayed && !force) return;
  const AudioCtx = window.AudioContext || window.webkitAudioContext;
  if (!AudioCtx) return;
  try {
    audioContext ||= new AudioCtx();
    const ctx = audioContext;
    if (ctx.state === 'suspended') ctx.resume();
    const now = ctx.currentTime + 0.02;
    const master = ctx.createGain();
    master.gain.setValueAtTime(0.0001, now);
    master.gain.exponentialRampToValueAtTime(0.16, now + 0.035);
    master.gain.exponentialRampToValueAtTime(0.0001, now + 0.92);
    master.connect(ctx.destination);

    const notes = [392, 523.25, 659.25, 783.99];
    notes.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = i === notes.length - 1 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(freq, now + i * 0.105);
      gain.gain.setValueAtTime(0.0001, now + i * 0.105);
      gain.gain.exponentialRampToValueAtTime(0.45, now + i * 0.105 + 0.025);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.105 + 0.24);
      osc.connect(gain);
      gain.connect(master);
      osc.start(now + i * 0.105);
      osc.stop(now + i * 0.105 + 0.28);
    });

    const sparkle = ctx.createOscillator();
    const sparkleGain = ctx.createGain();
    sparkle.type = 'square';
    sparkle.frequency.setValueAtTime(1046.5, now + 0.42);
    sparkle.frequency.exponentialRampToValueAtTime(1568, now + 0.74);
    sparkleGain.gain.setValueAtTime(0.0001, now + 0.42);
    sparkleGain.gain.exponentialRampToValueAtTime(0.10, now + 0.47);
    sparkleGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.82);
    sparkle.connect(sparkleGain);
    sparkleGain.connect(master);
    sparkle.start(now + 0.42);
    sparkle.stop(now + 0.86);

    introSoundPlayed = true;
  } catch (error) {
    // Browsers may block sound before the first user interaction. In that case we simply stay silent.
  }
}

function armIntroSound() {
  const playOnce = () => playGameStartSound();
  window.addEventListener('pointerdown', playOnce, { once: true });
  window.addEventListener('keydown', playOnce, { once: true });
  window.setTimeout(() => playGameStartSound(), 260);
}


const categoryLabels = {
  ki_bias: 'KI-Bias',
  ueberwachung: 'Überwachung',
  datenschutz: 'Datenschutz',
  smart_city: 'Smart City',
  ressourcen: 'Ressourcen',
  stadt: 'Stadtentwicklung',
  arbeit: 'Arbeit',
  mobilitaet: 'Mobilität',
  industrie: 'Industrie',
  risiko: 'Risiko'
};

const tabLabels = {
  overview: 'Story',
  perspectives: 'Rollen',
  theories: 'Theorien',
  ai: 'KI-Lupe',
  sources: 'Quellen',
  quiz: 'Quiz'
};

const policyTexts = {
  0: {
    title: 'Stoppen / verbieten',
    text: 'Die riskante Praxis wird gestoppt. Das schützt Betroffene kurzfristig, kann aber Nutzen, Effizienz oder Problemlösung einschränken.'
  },
  1: {
    title: 'Streng regulieren',
    text: 'Das System läuft nur unter Auflagen weiter: Transparenz, unabhängige Prüfung, Beschwerdewege, Zweckbindung und klare Verantwortliche.'
  },
  2: {
    title: 'Weiterlaufen lassen / ausbauen',
    text: 'Nutzen und Innovation werden priorisiert. Das kann sinnvoll sein, erhöht aber die Pflicht, Schäden aktiv zu messen und zu begrenzen.'
  }
};

async function init() {
  initTheme();
  initIntro();
  cases = await fetch('cases.json').then(r => r.json());
  filteredCases = [...cases];
  document.getElementById('totalCasesPill').textContent = `${cases.length} Fälle`;
  bindShellControls();
  renderLegend();
  renderPins();
  renderList();
  renderSourcesDialog();

  initialCaseId = new URLSearchParams(location.search).get('case');
  if (initialCaseId && cases.some(c => c.id === initialCaseId)) {
    selectCase(initialCaseId, { keepJourney: true });
  }
}


function initIntro() {
  const intro = document.getElementById('introScreen');
  armIntroSound();
  const finish = () => {
    playGameStartSound();
    showMapSelection();
  };
  if (!intro) return;
  intro.addEventListener('click', finish, { once: true });
  intro.addEventListener('keydown', event => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      finish();
    }
  });
  window.setTimeout(finish, 1900);
}

function showMapSelection() {
  if (introDone && document.body.classList.contains('map-select-mode')) return;
  introDone = true;
  const intro = document.getElementById('introScreen');
  if (intro) intro.classList.add('intro-hidden');
  document.body.classList.remove('intro-active');
  if (!selectedCase) {
    document.body.classList.add('map-select-mode');
    document.body.classList.remove('info-expanded');
    updateMapStatus();
  } else {
    document.body.classList.remove('map-select-mode');
  }
}

function openMapSelection() {
  selectedCase = null;
  selectedTab = 'overview';
  quizState = null;
  gameState = null;
  history.replaceState(null, '', location.pathname);
  renderPins();
  renderList();
  renderDossier();
  document.body.classList.remove('info-expanded');
  showMapSelection();
}

function initTheme() {
  const saved = localStorage.getItem('ethikAtlasTheme');
  const prefersDark = window.matchMedia?.('(prefers-color-scheme: dark)').matches;
  applyTheme(saved || (prefersDark ? 'dark' : 'light'));
}

function toggleTheme() {
  const next = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
  applyTheme(next);
  localStorage.setItem('ethikAtlasTheme', next);
}

function applyTheme(theme) {
  const clean = theme === 'dark' ? 'dark' : 'light';
  document.documentElement.dataset.theme = clean;
  document.body?.classList.toggle('theme-dark', clean === 'dark');
  document.body?.classList.toggle('theme-light', clean !== 'dark');
  const btn = document.getElementById('themeToggle');
  if (btn) {
    btn.textContent = clean === 'dark' ? 'Hellmodus' : 'Dunkelmodus';
    btn.setAttribute('aria-pressed', String(clean === 'dark'));
  }
}

function bindShellControls() {
  document.getElementById('searchInput').addEventListener('input', applyFilters);
  document.getElementById('categoryFilter').addEventListener('change', applyFilters);
  document.getElementById('aboutBtn').addEventListener('click', () => document.getElementById('aboutDialog').showModal());
  document.getElementById('sourcesBtn').addEventListener('click', () => document.getElementById('sourcesDialog').showModal());
  document.getElementById('themeToggle')?.addEventListener('click', toggleTheme);
  document.getElementById('mapOnlyBtn')?.addEventListener('click', openMapSelection);
  window.addEventListener('keydown', event => {
    if (event.key === 'Escape' && document.body.classList.contains('info-expanded')) {
      document.body.classList.remove('info-expanded');
      updateExpandButton();
    }
  });
  document.querySelectorAll('[data-close]').forEach(btn => {
    btn.addEventListener('click', () => document.getElementById(btn.dataset.close).close());
  });
}

function applyFilters() {
  const q = document.getElementById('searchInput').value.trim().toLowerCase();
  const category = document.getElementById('categoryFilter').value;

  filteredCases = cases.filter(c => {
    const text = [
      c.city, c.country, c.theme, c.shortTitle, c.subtitle,
      c.story, c.ethicalProblem, c.trueEventBasis,
      ...(c.values || []), ...(c.stakeholders || [])
    ].join(' ').toLowerCase();
    const matchesSearch = !q || text.includes(q);
    const matchesCategory = category === 'all' || c.category === category;
    return matchesSearch && matchesCategory;
  });

  renderList();
  renderPins();
  updateMapStatus();
}

function renderLegend() {
  const byCategory = new Map();
  cases.forEach(c => {
    if (!byCategory.has(c.category)) byCategory.set(c.category, c.markerColor);
  });
  document.getElementById('legend').innerHTML = Array.from(byCategory.entries()).map(([cat, color]) => `
    <button class="legend-pill" type="button" data-category="${escapeAttr(cat)}">
      <span class="legend-dot" style="background:${escapeAttr(color)}"></span>${escapeHtml(categoryLabels[cat] || cat)}
    </button>
  `).join('');
  document.querySelectorAll('[data-category]').forEach(btn => {
    btn.addEventListener('click', () => {
      document.getElementById('categoryFilter').value = btn.dataset.category;
      applyFilters();
    });
  });
}

function renderPins() {
  const layer = document.getElementById('pinLayer');
  const visibleIds = new Set(filteredCases.map(c => c.id));
  layer.innerHTML = cases.map(c => {
    const { x, y } = projectCoordinates(c.coordinates);
    const active = selectedCase?.id === c.id ? 'active' : '';
    const muted = visibleIds.has(c.id) ? '' : 'muted';
    return `
      <button class="map-pin ${active} ${muted}" type="button" data-pin-id="${escapeAttr(c.id)}" title="${escapeAttr(c.city)} – ${escapeAttr(c.shortTitle)}" style="--x:${x}%; --y:${y}%; --pin:${escapeAttr(c.markerColor)}">
        <span class="pin-label">${escapeHtml(c.city)}</span>
      </button>
    `;
  }).join('');
  layer.querySelectorAll('[data-pin-id]').forEach(pin => pin.addEventListener('click', () => selectCase(pin.dataset.pinId)));
}

function projectCoordinates(coordinates) {
  const [lat, lon] = coordinates;
  const x = clamp(((lon + 180) / 360) * 100, 2, 98);
  const y = clamp(((90 - lat) / 180) * 100, 6, 94);
  return { x: x.toFixed(3), y: y.toFixed(3) };
}

function renderList() {
  const list = document.getElementById('caseList');
  document.getElementById('caseCount').textContent = String(filteredCases.length);
  if (!filteredCases.length) {
    list.innerHTML = '<div class="no-results">Keine passenden Fälle. Suche oder Filter zurücksetzen.</div>';
    return;
  }
  list.innerHTML = filteredCases.map(c => `
    <button class="case-item ${selectedCase?.id === c.id ? 'active' : ''}" type="button" data-case-id="${escapeAttr(c.id)}">
      <span class="case-dot" style="background:${escapeAttr(c.markerColor)}"></span>
      <span><strong>${escapeHtml(c.city)}</strong><span>${escapeHtml(c.theme)} · ${escapeHtml(c.shortTitle)}</span></span>
    </button>
  `).join('');
  list.querySelectorAll('[data-case-id]').forEach(btn => btn.addEventListener('click', () => selectCase(btn.dataset.caseId)));
}

function selectCase(id, options = {}) {
  const next = cases.find(c => c.id === id);
  if (!next) return;
  selectedCase = next;
  selectedTab = 'overview';
  quizState = null;
  gameState = null;
  history.replaceState(null, '', `?case=${encodeURIComponent(id)}`);
  if (!options.keepJourney) {
    document.body.classList.remove('map-select-mode');
    document.body.classList.remove('intro-active');
    document.getElementById('introScreen')?.classList.add('intro-hidden');
    introDone = true;
  }
  renderPins();
  renderList();
  renderDossier();
  updateMapStatus();
}

function updateMapStatus() {
  const status = document.getElementById('mapStatus');
  const title = document.getElementById('mapTitle');
  if (selectedCase) {
    title.textContent = `${selectedCase.city}: ${selectedCase.shortTitle}`;
    status.textContent = `${filteredCases.length} Fälle im Filter · ausgewählt: ${selectedCase.city}`;
  } else {
    title.textContent = 'Globale Ethikfälle auf einen Blick';
    status.textContent = `${filteredCases.length} Fälle sichtbar. Wähle einen Pin oder eine Stadt links aus.`;
  }
}

function renderDossier() {
  const empty = document.getElementById('emptyState');
  const dossier = document.getElementById('dossier');
  if (!selectedCase) {
    empty.classList.remove('hidden');
    dossier.classList.add('hidden');
    dossier.innerHTML = '';
    return;
  }

  const c = selectedCase;
  empty.classList.add('hidden');
  dossier.classList.remove('hidden');
  dossier.innerHTML = `
    <section class="dossier-hero">
      <div class="hero-top">
        <span class="category-pill"><span class="legend-dot" style="background:${escapeAttr(c.markerColor)}"></span>${escapeHtml(c.theme)}</span>
        <div class="hero-actions">
          <span class="source-count">${c.sources?.length || 0} Quellen</span>
          <button class="small-btn expand-dossier" id="expandDossierBtn" type="button">Lesemodus</button>
        </div>
      </div>
      <h2>${escapeHtml(c.city)}</h2>
      <p class="subtitle"><strong>${escapeHtml(c.shortTitle)}</strong><br>${escapeHtml(c.subtitle)}</p>
      <div class="hero-facts">
        <span>${escapeHtml(c.country)}</span>
        <span>${escapeHtml(c.values?.[0] || 'Ethik')}</span>
        <span>${escapeHtml(c.trueEventBasis || 'realer Fall')}</span>
      </div>
    </section>
    <nav class="dossier-tabs" aria-label="Dossier-Reiter">
      ${Object.entries(tabLabels).map(([key, label]) => `
        <button class="tab-btn ${selectedTab === key ? 'active' : ''}" type="button" data-tab="${escapeAttr(key)}">${escapeHtml(label)}</button>
      `).join('')}
    </nav>
    <div class="dossier-body" id="dossierBody"></div>
  `;

  document.getElementById('expandDossierBtn')?.addEventListener('click', () => {
    document.body.classList.toggle('info-expanded');
    updateExpandButton();
  });
  updateExpandButton();

  dossier.querySelectorAll('[data-tab]').forEach(btn => {
    btn.addEventListener('click', () => {
      selectedTab = btn.dataset.tab;
      dossier.querySelectorAll('[data-tab]').forEach(b => b.classList.toggle('active', b.dataset.tab === selectedTab));
      renderDossierTab();
    });
  });
  renderDossierTab();
}

function renderDossierTab() {
  const body = document.getElementById('dossierBody');
  if (!body || !selectedCase) return;
  const c = selectedCase;

  if (selectedTab === 'perspectives') {
    body.innerHTML = perspectivesTab(c);
    bindPerspectiveControls(c);
    return;
  }
  if (selectedTab === 'theories') {
    body.innerHTML = theoriesTab(c);
    return;
  }
  if (selectedTab === 'ai') {
    body.innerHTML = aiTab();
    bindAiControls();
    return;
  }
  if (selectedTab === 'sources') {
    body.innerHTML = sourcesTab(c);
    return;
  }
  if (selectedTab === 'quiz') {
    body.innerHTML = quizTab(c);
    bindQuizControls(c);
    return;
  }
  body.innerHTML = overviewTab(c);
  bindReflectionControls(c);
}

function updateExpandButton() {
  const btn = document.getElementById('expandDossierBtn');
  if (!btn) return;
  btn.textContent = document.body.classList.contains('info-expanded') ? 'Karte zurück' : 'Lesemodus';
  btn.setAttribute('aria-pressed', String(document.body.classList.contains('info-expanded')));
}

function overviewTab(c) {
  return `
    ${card('Kurzstory', `<p>${escapeHtml(c.story)}</p>`, 'primary')}
    ${c.trueEventBasis ? card('Faktenbasis', `<p>${escapeHtml(c.trueEventBasis)}</p>`) : ''}
    ${card('Ethisches Kernproblem', `<p>${escapeHtml(c.ethicalProblem)}</p>`)}
    ${card('Zeitstrahl', `<div class="timeline">${(c.timeline || []).map(t => `<div class="timeline-item"><div class="timeline-year">${escapeHtml(t.year)}</div><div class="timeline-text">${escapeHtml(t.text)}</div></div>`).join('')}</div>`)}
  `;
}

function perspectivesTab(c) {
  const names = Object.keys(c.perspectives || {});
  return `
    <div class="split-mini">
      ${card('Betroffene Gruppen', `<div class="tag-row">${(c.stakeholders || []).map(x => `<span class="tag">${escapeHtml(x)}</span>`).join('')}</div>`)}
      ${card('Werte-Konflikt', `<div class="tag-row">${(c.values || []).map(x => `<span class="tag">${escapeHtml(x)}</span>`).join('')}</div>`)}
    </div>
    <section class="dossier-card primary">
      <h3>Perspektivwechsel</h3>
      <div class="perspective-tabs">
        ${names.map((name, i) => `<button class="small-btn ${i === 0 ? 'active' : ''}" type="button" data-perspective="${escapeAttr(name)}">${escapeHtml(name)}</button>`).join('')}
      </div>
      <div class="perspective-text" id="perspectiveText">${escapeHtml(c.perspectives?.[names[0]] || '')}</div>
    </section>
    ${card('Leitfrage', `<p>Wer bekommt Nutzen, wer trägt Risiko, und wer darf mitentscheiden?</p>`)}
  `;
}

function decisionTab(c) {
  const compareOptions = cases.filter(x => x.id !== c.id).map(x => `<option value="${escapeAttr(x.id)}">${escapeHtml(x.city)} – ${escapeHtml(x.theme)}</option>`).join('');
  return `
    <section class="dossier-card primary">
      <h3>Folgen- und Policy-Slider</h3>
      <p class="mini-copy">Ziehe den Regler, um drei Handlungslogiken zu vergleichen.</p>
      <div class="slider-wrap">
        <input type="range" min="0" max="2" value="1" step="1" id="policySlider">
        <div class="slider-labels"><span>Stoppen</span><span>Regulieren</span><span>Ausbauen</span></div>
      </div>
      <div class="policy-output" id="policyOutput"></div>
    </section>
    ${card('Ethik-Barometer', `<p class="mini-copy">Die Werte sind keine objektiven Messwerte, sondern Gesprächsimpulse auf einer Skala von 1 bis 5: Schaden, Reichweite, Technik-Anteil, politische Verantwortung und individuelle Betroffenheit.</p><div class="score-grid">${scoreRows(c.scores || {})}</div>`)}
    <section class="compare-box">
      <h3>Städte vergleichen</h3>
      <div class="compare-selects">
        <select id="compareSelect">${compareOptions}</select>
        <button class="small-btn" id="compareBtn" type="button">Vergleichen</button>
      </div>
      <div class="policy-output hidden" id="compareOutput"></div>
    </section>
  `;
}

function theoriesTab(c) {
  const values = (c.values || []).join(', ') || 'Gerechtigkeit';
  const theories = c.theories || {};
  const consequentialism = theories.consequentialism
    || `Welche Handlungsoption verringert den Schaden und erhöht den Nutzen für die Betroffenen? Im Fall ${c.city} sind dabei besonders ${values} abzuwägen.`;
  const deontology = theories.deontology
    || 'Unabhängig vom möglichen Nutzen müssen Rechte, Pflichten und moralische Grenzen beachtet werden. Entscheidungen brauchen klare Verantwortlichkeit und müssen anfechtbar sein.';
  const virtueDutyEthics = theories.virtue_duty_ethics
    || `Eine verantwortungsvolle Haltung orientiert sich an ${values}, nimmt Betroffene ernst und fragt nach den Absichten der handelnden Personen und Organisationen.`;
  return `
    ${card('Konsequentialismus – Bewertung nach den Folgen', `<p class="mini-copy">Entscheidend sind Nutzen, Schaden und die Folgen für alle Betroffenen.</p><p>${escapeHtml(consequentialism)}</p>`)}
    ${card('Deontologie – Bewertung nach Pflichten und Rechten', `<p class="mini-copy">Entscheidend ist, ob moralische Pflichten und die Rechte der Menschen gewahrt werden.</p><p>${escapeHtml(deontology)}</p>`)}
    ${card('Gesinnungsethik – Bewertung nach Haltung und Absicht', `<p class="mini-copy">Entscheidend sind die moralische Haltung, die Absicht und die übernommene Verantwortung der Handelnden.</p><p>${escapeHtml(virtueDutyEthics)}</p>`)}
    ${card(`Theorien im Vergleich: ${c.city}`, `<p>Die Theorien können zu verschiedenen Bewertungen kommen: Der Konsequentialismus prüft die Folgen, die Deontologie unverletzliche Pflichten und Rechte und die Gesinnungsethik die Haltung der Handelnden. So lässt sich der Fall begründet aus drei ethischen Blickwinkeln diskutieren.</p>`, 'primary')}
  `;
}

function aiTab() {
  return `
    <section class="ai-box primary">
      <h3>Quellengebundener Ethik-Assistent</h3>
      <p class="mini-copy">Diese Online-Version arbeitet direkt im Browser mit den kuratierten Daten des ausgewählten Dossiers.</p>
      <textarea id="aiNote" class="ai-note" maxlength="600" placeholder="Optionaler Fokus: z. B. 'einfach erklären', 'aus Sicht einer betroffenen Person', 'für Präsentation zusammenfassen'"></textarea>
      <div class="ai-actions">
        <button class="small-btn" type="button" data-ai="explain">Einfach erklären</button>
        <button class="small-btn" type="button" data-ai="perspectives">Perspektiven</button>
        <button class="small-btn" type="button" data-ai="compass">Ethik-Kompass</button>
        <button class="small-btn" type="button" data-ai="policy">Policy-Simulation</button>
        <button class="small-btn" type="button" data-ai="recommend">Ähnliche Fälle</button>
      </div>
      <div class="ai-output" id="aiOutput">Wähle eine KI-Aktion. Die Antwort bleibt auf das Dossier beschränkt.</div>
    </section>
  `;
}



function gameTab(c) {
  if (!gameState || gameState.caseId !== c.id) gameState = createGameState(c);
  if (gameState.finished) return gameResultHtml(c);
  const mission = gameState.missions[gameState.step];
  const selected = gameState.answers[gameState.step];
  const locked = selected !== undefined;
  const points = gameState.answers.reduce((sum, answer, index) => sum + (answer === gameState.missions[index]?.answer ? 100 : 0), 0);
  return `
    <section class="game-card primary">
      <div class="game-arena-top">
        <div>
          <span class="quiz-kicker">Ethik-Mission</span>
          <h3>Rette die faire Entscheidung in ${escapeHtml(c.city)}</h3>
          <p class="mini-copy">Du spielst dich durch ${gameState.missions.length} Missionen. Jede richtige Entscheidung gibt 100 Punkte.</p>
        </div>
        <div class="game-scorebox">
          <strong>${points}</strong>
          <span>Punkte</span>
        </div>
      </div>
      <div class="game-hud" aria-label="Spielstand">
        <span>Mission ${gameState.step + 1}/${gameState.missions.length}</span>
        <span>${'★'.repeat(gameState.answers.filter((answer, index) => answer === gameState.missions[index]?.answer).length)}${'☆'.repeat(gameState.missions.length - gameState.answers.filter((answer, index) => answer === gameState.missions[index]?.answer).length)}</span>
      </div>
      <div class="game-meter"><i style="width:${((gameState.step + 1) / gameState.missions.length) * 100}%"></i></div>
      <div class="mission-card">
        <span class="mission-badge">${escapeHtml(mission.badge)}</span>
        <h4>${escapeHtml(mission.title)}</h4>
        <p>${escapeHtml(mission.prompt)}</p>
      </div>
      <div class="mission-options">
        ${mission.options.map((option, index) => {
          const cls = locked ? (index === mission.answer ? 'correct' : selected === index ? 'wrong' : '') : '';
          return `<button class="mission-option ${selected === index ? 'selected' : ''} ${cls}" type="button" data-game-option="${index}" ${locked ? 'disabled' : ''}>
            <span>${escapeHtml(mission.icons[index] || '◆')}</span>
            <b>${escapeHtml(option.title)}</b>
            <small>${escapeHtml(option.text)}</small>
          </button>`;
        }).join('')}
      </div>
      ${locked ? `<div class="mission-feedback ${selected === mission.answer ? 'good' : 'try'}">
        <strong>${selected === mission.answer ? 'Treffer!' : 'Fast!'}</strong>
        ${escapeHtml(mission.explanation)}
      </div>` : ''}
      <div class="quiz-actions">
        <button class="small-btn" type="button" id="restartGameBtn">Spiel neu starten</button>
        <button class="small-btn quiz-next" type="button" id="nextGameBtn" ${!locked ? 'disabled' : ''}>${gameState.step === gameState.missions.length - 1 ? 'Endscore anzeigen' : 'Nächste Mission'}</button>
      </div>
    </section>
    ${card('Spielregel', '<p>Das Spiel nutzt nur Informationen aus dem Stadt-Dossier. Ziel ist nicht Auswendiglernen, sondern: Thema erkennen, Betroffene sehen, Werte abwägen und faire Optionen auswählen.</p>')}
  `;
}

function createGameState(c) {
  return {
    caseId: c.id,
    step: 0,
    answers: [],
    finished: false,
    missions: buildGameMissions(c)
  };
}

function buildGameMissions(c) {
  const otherCases = cases.filter(x => x.id !== c.id);
  const values = unique([...(c.values || []), ...otherCases.flatMap(x => x.values || [])]);
  const stakeholders = unique([...(c.stakeholders || []), ...otherCases.flatMap(x => x.stakeholders || [])]);
  const themes = unique([c.theme, ...otherCases.map(x => x.theme)]);
  const fairShort = shortAnswer(c.whatWouldBeFair || 'Transparenz, Kontrolle und Mitentscheidung stärken.');
  return [
    makeMission(
      'Scan den Fall',
      'Thema finden',
      `Welches Thema passt am besten zu ${c.city}?`,
      c.theme,
      themes,
      `Der Fall wird im Dossier als „${c.theme}“ eingeordnet.`
    ),
    makeMission(
      'Schutzschild wählen',
      'Wert erkennen',
      'Welcher Wert ist für eine faire Lösung besonders wichtig?',
      (c.values || ['Gerechtigkeit'])[0],
      values,
      'Werte helfen dir zu prüfen, ob eine Lösung nur effizient wirkt oder wirklich fair ist.'
    ),
    makeMission(
      'Stakeholder retten',
      'Betroffene sehen',
      'Welche Gruppe muss bei der Entscheidung unbedingt mitgedacht werden?',
      (c.stakeholders || ['Betroffene'])[0],
      stakeholders,
      'Ethische Entscheidungen werden besser, wenn Betroffene nicht nur Objekt der Entscheidung sind.'
    ),
    {
      badge: 'Finale Entscheidung',
      title: 'Wähle den fairsten Move',
      prompt: 'Welche Handlung passt am besten zur Idee des Dossiers?',
      options: shuffleDeterministic([
        { title: fairShort, text: 'Betroffene, Risiken und Kontrolle werden ernst genommen.' },
        { title: 'Nur Tempo zählt', text: 'Schnell umsetzen, auch wenn Risiken unklar bleiben.' },
        { title: 'Betroffene später fragen', text: 'Erst entscheiden, danach erklären.' },
        { title: 'Probleme verstecken', text: 'Kritik ignorieren, damit das Projekt positiv wirkt.' }
      ], `final-${c.id}`),
      get answer() { return this.options.findIndex(o => o.title === fairShort); },
      explanation: `Fair wäre laut Dossier vor allem: ${fairShort}`,
      icons: ['✦', '⚡', '◌', '◇']
    }
  ];
}

function makeMission(badge, title, prompt, correct, pool, explanation) {
  const correctText = String(correct || 'Nicht angegeben');
  const mixed = shuffleDeterministic(unique([correctText, ...pool.filter(x => String(x) !== correctText)]), `${badge}-${prompt}`).slice(0, 4);
  if (!mixed.includes(correctText)) mixed[0] = correctText;
  const labels = shuffleDeterministic(mixed, `${prompt}-${correctText}`);
  return {
    badge,
    title,
    prompt,
    options: labels.map(label => ({ title: label, text: label === correctText ? 'Passt zum ausgewählten Dossier.' : 'Klingt möglich, gehört hier aber nicht am besten hin.' })),
    answer: labels.indexOf(correctText),
    explanation,
    icons: ['◆', '●', '▲', '■']
  };
}

function bindGameControls(c) {
  document.querySelectorAll('[data-game-option]').forEach(btn => {
    btn.addEventListener('click', () => {
      gameState.answers[gameState.step] = Number(btn.dataset.gameOption);
      playMissionSound(gameState.answers[gameState.step] === gameState.missions[gameState.step].answer);
      renderDossierTab();
    });
  });
  document.getElementById('restartGameBtn')?.addEventListener('click', () => {
    gameState = createGameState(c);
    renderDossierTab();
  });
  document.getElementById('nextGameBtn')?.addEventListener('click', () => {
    if (gameState.answers[gameState.step] === undefined) return;
    if (gameState.step >= gameState.missions.length - 1) gameState.finished = true;
    else gameState.step += 1;
    renderDossierTab();
  });
  document.querySelectorAll('[data-tab]').forEach(btn => {
    btn.addEventListener('click', () => {
      selectedTab = btn.dataset.tab;
      document.querySelectorAll('[data-tab]').forEach(b => b.classList.toggle('active', b.dataset.tab === selectedTab));
      renderDossierTab();
    });
  });
}

function playMissionSound(success) {
  const AudioCtx = window.AudioContext || window.webkitAudioContext;
  if (!AudioCtx) return;
  try {
    audioContext ||= new AudioCtx();
    const ctx = audioContext;
    if (ctx.state === 'suspended') ctx.resume();
    const now = ctx.currentTime + 0.01;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = success ? 'triangle' : 'sawtooth';
    osc.frequency.setValueAtTime(success ? 660 : 220, now);
    osc.frequency.exponentialRampToValueAtTime(success ? 990 : 160, now + 0.16);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(success ? 0.08 : 0.04, now + 0.025);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.22);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.24);
  } catch (error) {}
}

function gameResultHtml(c) {
  const correct = gameState.missions.reduce((sum, mission, index) => sum + (gameState.answers[index] === mission.answer ? 1 : 0), 0);
  const total = gameState.missions.length;
  const points = correct * 100;
  const percent = Math.round((correct / total) * 100);
  const rank = percent === 100 ? 'Ethik-Champion' : percent >= 75 ? 'Dilemma-Profi' : percent >= 50 ? 'Fairness-Scout' : 'Nachwuchs-Ermittler:in';
  return `
    <section class="game-card primary result">
      <div class="game-arena-top">
        <div>
          <span class="quiz-kicker">Mission abgeschlossen</span>
          <h3>${escapeHtml(rank)}</h3>
          <p>Du hast ${correct} von ${total} Missionen geschafft.</p>
        </div>
        <div class="game-scorebox big">
          <strong>${points}</strong>
          <span>Punkte</span>
        </div>
      </div>
      <div class="game-result-grid">
        <div><strong>${percent}%</strong><span>Wissensscore</span></div>
        <div><strong>${'★'.repeat(correct)}${'☆'.repeat(total - correct)}</strong><span>Missionen</span></div>
      </div>
      <div class="quiz-review">
        ${gameState.missions.map((mission, index) => {
          const chosen = gameState.answers[index];
          const ok = chosen === mission.answer;
          return `<div class="review-item ${ok ? 'ok' : 'wrong'}">
            <strong>${ok ? 'Richtig' : 'Lernmoment'}: ${escapeHtml(mission.title)}</strong>
            <span>Deine Wahl: ${escapeHtml(mission.options[chosen]?.title || 'keine')} · Lösung: ${escapeHtml(mission.options[mission.answer]?.title || '')}</span>
            <em>${escapeHtml(mission.explanation)}</em>
          </div>`;
        }).join('')}
      </div>
      <div class="quiz-actions">
        <button class="small-btn" type="button" id="restartGameBtn">Noch einmal spielen</button>
        <button class="small-btn" type="button" data-tab="overview">Dossier lesen</button>
      </div>
    </section>
  `;
}

function quizTab(c) {
  if (!quizState || quizState.caseId !== c.id) quizState = createQuizState(c);
  const q = quizState.questions[quizState.step];
  if (quizState.finished) return quizResultHtml(c);
  const progress = `${quizState.step + 1}/${quizState.questions.length}`;
  const selected = quizState.answers[quizState.step];
  return `
    <section class="quiz-card primary">
      <div class="quiz-head">
        <div>
          <span class="quiz-kicker">KI-Quizgenerator</span>
          <h3>Teste dein Wissen zu ${escapeHtml(c.city)}</h3>
        </div>
        <span class="quiz-progress">${escapeHtml(progress)}</span>
      </div>
      <p class="mini-copy">Das Quiz wird aus den kuratierten Dossierdaten erzeugt. Keine Zusatzfakten, kein Raten aus dem Internet.</p>
      <div class="quiz-meter" aria-label="Quiz-Fortschritt"><i style="width:${((quizState.step + 1) / quizState.questions.length) * 100}%"></i></div>
      <div class="quiz-question">${escapeHtml(q.question)}</div>
      <div class="quiz-options">
        ${q.options.map((option, index) => `
          <button class="quiz-option ${selected === index ? 'selected' : ''}" type="button" data-quiz-option="${index}">
            <span>${String.fromCharCode(65 + index)}</span>${escapeHtml(option)}
          </button>
        `).join('')}
      </div>
      <div class="quiz-actions">
        <button class="small-btn" type="button" id="restartQuizBtn">Neu starten</button>
        <button class="small-btn quiz-next" type="button" id="nextQuizBtn" ${selected === undefined ? 'disabled' : ''}>${quizState.step === quizState.questions.length - 1 ? 'Score anzeigen' : 'Weiter'}</button>
      </div>
    </section>
    ${card('Warum spielerisch?', '<p>Das Quiz zwingt nicht zum Auswendiglernen, sondern prüft, ob du Thema, Betroffene, Werte und faire Handlungsoptionen verstanden hast.</p>')}
  `;
}

function createQuizState(c) {
  return {
    caseId: c.id,
    step: 0,
    answers: [],
    finished: false,
    questions: buildQuizQuestions(c)
  };
}

function buildQuizQuestions(c) {
  const otherCases = cases.filter(x => x.id !== c.id);
  const themes = unique([c.theme, ...otherCases.map(x => x.theme)]);
  const values = unique([...(c.values || []), ...otherCases.flatMap(x => x.values || [])]);
  const stakeholders = unique([...(c.stakeholders || []), ...otherCases.flatMap(x => x.stakeholders || [])]);
  const cities = unique([c.city, ...otherCases.map(x => x.city)]);
  const timeline = (c.timeline || [])[0];
  const qs = [
    makeQuestion(`Welches Thema beschreibt den Fall ${c.city} am besten?`, c.theme, themes, `Der Fall wird im Dossier unter „${c.theme}“ geführt.`),
    makeQuestion('Welche Gruppe gehört zu den direkt betroffenen Stakeholdern?', (c.stakeholders || ['Betroffene'])[0], stakeholders, 'Stakeholder sind wichtig, weil sie Nutzen und Risiko oft ungleich tragen.'),
    makeQuestion('Welcher Wert spielt in diesem Fall besonders eine Rolle?', (c.values || ['Gerechtigkeit'])[0], values, 'Der Werte-Konflikt hilft zu erkennen, warum der Fall ethisch schwierig ist.'),
    makeQuestion('Zu welcher Stadt gehört dieses Dilemma?', c.city, cities, `Dieses Quiz bezieht sich gerade auf das Dossier ${c.city}.`),
    timeline ? makeQuestion(`Welcher Zeitpunkt passt zum Zeitstrahl von ${c.city}?`, String(timeline.year), unique([String(timeline.year), ...otherCases.flatMap(x => (x.timeline || []).map(t => String(t.year)))]), timeline.text) :
      makeQuestion('Was ist die faire Grundidee im Dossier?', shortAnswer(c.whatWouldBeFair), [shortAnswer(c.whatWouldBeFair), 'Risiken ignorieren', 'Nur Effizienz bewerten', 'Betroffene ausschließen'], 'Fairness bedeutet hier: Kontrolle, Transparenz und Mitentscheidung ernst nehmen.')
  ];
  return qs.slice(0, 5);
}

function makeQuestion(question, correct, pool, explanation) {
  const correctText = String(correct || 'Nicht angegeben');
  const options = shuffleDeterministic(unique([correctText, ...pool.filter(x => String(x) !== correctText)]), question).slice(0, 4);
  if (!options.includes(correctText)) options[0] = correctText;
  const finalOptions = shuffleDeterministic(options, `${question}-${correctText}`);
  return { question, options: finalOptions, answer: finalOptions.indexOf(correctText), explanation };
}

function bindQuizControls(c) {
  document.querySelectorAll('[data-quiz-option]').forEach(btn => {
    btn.addEventListener('click', () => {
      quizState.answers[quizState.step] = Number(btn.dataset.quizOption);
      renderDossierTab();
    });
  });
  document.getElementById('restartQuizBtn')?.addEventListener('click', () => {
    quizState = createQuizState(c);
    renderDossierTab();
  });
  document.getElementById('nextQuizBtn')?.addEventListener('click', () => {
    if (quizState.answers[quizState.step] === undefined) return;
    if (quizState.step >= quizState.questions.length - 1) quizState.finished = true;
    else quizState.step += 1;
    renderDossierTab();
  });
  document.querySelectorAll('[data-tab]').forEach(btn => {
    btn.addEventListener('click', () => {
      selectedTab = btn.dataset.tab;
      document.querySelectorAll('[data-tab]').forEach(b => b.classList.toggle('active', b.dataset.tab === selectedTab));
      renderDossierTab();
    });
  });
}

function quizResultHtml(c) {
  const score = quizState.questions.reduce((sum, q, index) => sum + (quizState.answers[index] === q.answer ? 1 : 0), 0);
  const total = quizState.questions.length;
  const percent = Math.round((score / total) * 100);
  const message = percent >= 80 ? 'Stark! Du hast den Fall sehr gut verstanden.' : percent >= 50 ? 'Guter Start. Schau dir Story und Werte-Konflikt noch einmal an.' : 'Noch Luft nach oben. Lies das Dossier kurz im Lesemodus und probiere es erneut.';
  return `
    <section class="quiz-card primary result">
      <div class="quiz-head">
        <div>
          <span class="quiz-kicker">Dein Ergebnis</span>
          <h3>${score} von ${total} Punkten</h3>
        </div>
        <div class="score-bubble">${percent}%</div>
      </div>
      <p>${escapeHtml(message)}</p>
      <div class="quiz-review">
        ${quizState.questions.map((q, index) => {
          const chosen = quizState.answers[index];
          const ok = chosen === q.answer;
          return `<div class="review-item ${ok ? 'ok' : 'wrong'}">
            <strong>${ok ? 'Richtig' : 'Nochmal anschauen'}: ${escapeHtml(q.question)}</strong>
            <span>Deine Antwort: ${escapeHtml(q.options[chosen] || 'keine')} · Lösung: ${escapeHtml(q.options[q.answer])}</span>
            <em>${escapeHtml(q.explanation)}</em>
          </div>`;
        }).join('')}
      </div>
      <div class="quiz-actions">
        <button class="small-btn" type="button" id="restartQuizBtn">Quiz neu starten</button>
        <button class="small-btn" type="button" data-tab="overview">Zur Story</button>
      </div>
    </section>
  `;
}

function unique(values) {
  return [...new Set(values.filter(Boolean).map(v => String(v).trim()).filter(Boolean))];
}

function shortAnswer(text = '') {
  const clean = String(text).replace(/\s+/g, ' ').trim();
  return clean.length > 90 ? `${clean.slice(0, 87)}...` : clean;
}

function shuffleDeterministic(items, seedText) {
  const arr = [...items];
  let seed = 0;
  for (const ch of String(seedText)) seed = (seed * 31 + ch.charCodeAt(0)) >>> 0;
  for (let i = arr.length - 1; i > 0; i--) {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    const j = seed % (i + 1);
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function sourcesTab(c) {
  return `
    ${card('Quellen zu diesem Fall', `<div class="sources">${(c.sources || []).map(s => `<a href="${escapeAttr(s.url)}" target="_blank" rel="noreferrer">${escapeHtml(s.label)}</a>`).join('')}</div>`)}
    ${card('Hinweis zur Nutzung', '<p>Die Dossiertexte sind didaktische Zusammenfassungen. Für die Abgabe sollten die verlinkten Quellen als Belegbasis genannt werden.</p>')}
  `;
}

function reflectionHtml(c) {
  if (!c.reflectionPrompts?.length) return '';
  return `<div class="reflection-list">${c.reflectionPrompts.map((q, index) => `<button class="reflection-chip" type="button" data-reflection="${index}">${escapeHtml(q)}</button>`).join('')}<div class="reflection-answer hidden" id="reflectionAnswer"></div></div>`;
}

function bindReflectionControls(c) {
  const answer = document.getElementById('reflectionAnswer');
  if (!answer) return;
  document.querySelectorAll('[data-reflection]').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('[data-reflection]').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      const question = c.reflectionPrompts?.[Number(btn.dataset.reflection)] || btn.textContent;
      answer.classList.remove('hidden');
      answer.innerHTML = `<strong>Mini-Denkimpuls:</strong><br>${escapeHtml(makeReflectionHint(c, question))}`;
      answer.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    });
  });
}

function makeReflectionHint(c, question) {
  const groups = (c.stakeholders || []).slice(0, 3).join(', ') || 'die Betroffenen';
  const values = (c.values || []).slice(0, 3).join(', ') || 'Fairness, Verantwortung und Transparenz';
  return `Frage dich bei ${c.city}: Welche Entscheidung würde ${groups} am meisten helfen, ohne ${values} zu verletzen? Die Leitfrage lautet: ${question}`;
}

function card(title, body, extraClass = '') {
  return `<section class="dossier-card ${escapeAttr(extraClass)}"><h3>${escapeHtml(title)}</h3>${body}</section>`;
}

function bindPerspectiveControls(c) {
  const text = document.getElementById('perspectiveText');
  document.querySelectorAll('[data-perspective]').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('[data-perspective]').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      text.textContent = c.perspectives?.[btn.dataset.perspective] || '';
    });
  });
}

function bindDecisionControls(c) {
  const slider = document.getElementById('policySlider');
  slider.addEventListener('input', () => renderPolicy(Number(slider.value), c));
  renderPolicy(Number(slider.value), c);

  const compareBtn = document.getElementById('compareBtn');
  compareBtn.addEventListener('click', () => compareCases(c.id, document.getElementById('compareSelect').value));
}

function renderPolicy(value, c) {
  const p = policyTexts[value];
  document.getElementById('policyOutput').innerHTML = `
    <strong>${escapeHtml(p.title)}</strong><br>
    ${escapeHtml(p.text)}
    <div class="success-note">Auf ${escapeHtml(c.city)} angewendet: ${escapeHtml(c.interactionHint || c.whatWouldBeFair)}</div>
  `;
}

function scoreRows(scores) {
  const labels = {
    harm: 'Schaden',
    reach: 'Reichweite',
    tech: 'Technik-Anteil',
    political: 'politische Verantwortung',
    personal: 'individuelle Betroffenheit'
  };
  return Object.entries(scores).map(([key, value]) => `
    <div class="score-row">
      <span>${escapeHtml(labels[key] || key)}</span>
      <div class="bar"><i style="width:${Number(value) * 20}%"></i></div>
      <span class="score-value">${escapeHtml(value)}/5</span>
    </div>
  `).join('');
}

function compareCases(id1, id2) {
  const a = cases.find(c => c.id === id1);
  const b = cases.find(c => c.id === id2);
  const out = document.getElementById('compareOutput');
  if (!a || !b || !out) return;
  const commonValues = (a.values || []).filter(v => (b.values || []).includes(v));
  const shared = commonValues.length ? commonValues.join(', ') : 'keine identischen Werte, aber vergleichbare Strukturkonflikte';
  out.classList.remove('hidden');
  out.innerHTML = `
    <strong>${escapeHtml(a.city)} vs. ${escapeHtml(b.city)}</strong><br>
    <b>Gemeinsam:</b> ${escapeHtml(shared)}.<br>
    <b>Unterschied:</b> ${escapeHtml(a.city)} fokussiert ${escapeHtml(a.theme)}, während ${escapeHtml(b.city)} ${escapeHtml(b.theme)} zeigt.<br>
    <b>Lehre:</b> Ethische Konflikte entstehen oft durch Macht, Ziele, fehlende Kontrolle und ungleich verteilte Risiken.
  `;
}

function bindAiControls() {
  document.querySelectorAll('[data-ai]').forEach(btn => btn.addEventListener('click', () => askAI(btn.dataset.ai)));
}

function askAI(mode) {
  const output = document.getElementById('aiOutput');
  if (!selectedCase || !output) return;
  output.classList.add('loading');
  output.textContent = 'Der Ethik-Assistent wertet die kuratierten Dossierdaten aus ...';
  window.setTimeout(() => {
    output.textContent = localAI(mode, selectedCase);
    output.classList.remove('loading');
  }, 180);
}

function localAI(mode, c) {
  if (mode === 'perspectives') {
    return Object.entries(c.perspectives || {}).map(([k, v]) => `${k}: ${v}`).join('\n\n');
  }
  if (mode === 'compass') {
    return `Autonomie: Betroffene brauchen Wahl-, Informations- und Widerspruchsmöglichkeiten.\nGerechtigkeit: Der Fall berührt ${c.values.join(', ')}.\nVerantwortung: Entscheidend ist, wer Schäden erkennt, verhindert und korrigiert.\nTransparenz: Quellen, Daten und Entscheidungswege müssen nachvollziehbar sein.\nNachhaltigkeit: Fairness muss langfristig und nicht nur kurzfristig gedacht werden.`;
  }
  if (mode === 'policy') {
    return `Stoppen: schützt vor akuten Schäden, kann aber Nutzen verhindern.\nRegulieren: verbindet Nutzung mit Kontrolle, Audits und Beschwerdewegen.\nAusbauen: priorisiert Nutzen, erhöht aber Begründungs- und Kontrollpflichten.`;
  }
  if (mode === 'recommend') {
    return (c.related || []).map(id => {
      const related = cases.find(x => x.id === id);
      return related ? `${related.city}: ähnliches Thema (${related.theme})` : null;
    }).filter(Boolean).join('\n') || 'Im Dossier sind keine ähnlichen Fälle hinterlegt.';
  }
  return `${c.city}: ${c.story}\n\nEthischer Konflikt: ${c.ethicalProblem}`;
}

function renderSourcesDialog() {
  const wrap = document.getElementById('allSources');
  wrap.innerHTML = cases.map(c => `
    <div class="source-group">
      <h3>${escapeHtml(c.city)} – ${escapeHtml(c.shortTitle)}</h3>
      ${(c.sources || []).map(s => `<a href="${escapeAttr(s.url)}" target="_blank" rel="noreferrer">${escapeHtml(s.label)}</a>`).join('')}
    </div>
  `).join('');
}

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function escapeHtml(str = '') {
  return String(str).replace(/[&<>'"]/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#039;', '"': '&quot;' }[ch]));
}
function escapeAttr(str = '') { return escapeHtml(str); }

init();
