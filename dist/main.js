import { installBackgroundMusic, installClickSounds, playClick, playFeedback } from './sound.js';
import { afterFeedbackPaint } from './render-queue.js';
import { prepareTurnAnimation } from './turn-animation.js';
import { signalArt } from './signal-art.js';
import { showInfluenceFeedback } from './influence-feedback.js';
import { createGame, getMetrics, applyAction, endTurn, ACTION_COSTS, TURN_DAYS, DIVERT_MISS_COST, isRestricted, SELECTABLE_SHELLS, canLure } from './engine.js';
import { shellChoices, shellDetails } from './shell.js';
import { createOcean, OCEAN_SECTORS, OBSERVATION_BASES } from './ocean.js';
import { createAvatar } from './avatar.js';
import { createAtlas } from './atlas.js';
import { createAtmosphere } from './atmos.js';
import { createTelemetry } from './telemetry.js';
import { describeAction } from './forecast.js';
import { createChip } from './chip.js';
import { SEASONS, YEAR_TURNS, seasonOf } from './sectors.js';
import { createRecords, portrait } from './records.js';
import { createFaceless } from './faceless.js';
import { showCurtain, painted } from './curtain.js';
import { createApFilm } from './apfilm.js';
import { runTutorial } from './tutorial.js';
import { playDivert } from './divert.js';
import { themeFor } from './sectors.js';

installClickSounds();
installBackgroundMusic();
const id = (name) => document.getElementById(name);
const pad = (number) => String(number).padStart(2, '0');
const code = (index) => `Z${pad(index + 1)}`;
const baseCode = (index) => `B${pad(index + 1)}`;
const decimal = (number, digits = 0) => Number(number).toFixed(digits);
const factions = { H: 'Human systems', M: 'Mobile life', C: 'Ecological community' };
const shipLabels = { trawler: 'Trawler', small: 'Small fishing vessel', cargo: 'Cargo / service ship' };
const speciesLabels = {
  biofilm: 'Biofilm', decomposers: 'Decomposers', phytoplankton: 'Phytoplankton', zooplankton: 'Zooplankton',
  seagrass: 'Seagrass', sponges: 'Sea sponges', mussels: 'Mussels', seaUrchins: 'Sea urchins', urchins: 'Sea urchins',
  jellyAdults: 'Adult jellyfish', jellyPolyps: 'Jellyfish polyps', jellyEphyrae: 'Juvenile jellyfish',
  forageFish: 'Schooling fish', reefFish: 'Reef fish', midSizeFish: 'Mid-size fish', largeSizeFish: 'Large fish',
  turtleVisits: 'Sea turtle visits', birdVisits: 'Seabird visits',
};
const lossLabels = {
  naturalDeaths: 'Natural', environmentDeaths: 'Stress', starvationDeaths: 'Starvation',
  predationLoss: 'Predation', fishingLoss: 'Catch', lifecycleDeaths: 'Lifecycle deaths', lifecycleTransfers: 'Lifecycle transfers',
};
const specimenNames = {
  'M-F-SAR': 'Schooling fish', 'M-F-REEF': 'Reef fish', 'M-F-MID': 'Mid-size fish', 'M-F-LARGE': 'Large fish',
  'M-TURTLE': 'Sea turtle', 'M-BIRD': 'Seabird', 'C-J-ADULT': 'Adult jellyfish', 'C-J-POLYP': 'Jellyfish polyps',
  'C-J-EPH': 'Juvenile jellyfish', 'C-BIO': 'Biofilm', 'C-DEC': 'Decomposers', 'C-PHY': 'Phytoplankton',
  'C-ZOO': 'Zooplankton', 'C-SEA-GRASS': 'Seagrass', 'C-MUSSEL': 'Mussels', 'C-SPONGE': 'Sea sponges',
  'C-URCHIN': 'Sea urchins', 'H-NODE': 'Compute node', 'H-COOL': 'Cooling unit', 'H-LINK': 'Network link',
  'H-TRAWLER': 'Trawler', 'H-SHIP': 'Fishing vessel', 'H-SERVICE': 'Service vessel',
};
const modeLabels = {
  idle: 'Listening', scan: 'Scanning', tune: 'Tuning', clean: 'Cleaning', renew: 'Reshelling',
  divert: 'Rerouting', uplink: 'Transmitting', alert: 'In distress', offline: 'Offline',
};

let state = createGame();
let zoneIndex = 0;
let baseIndex = 0;
let reports = [];
let operatorTimer;
let mapButtons = [];
let undoStack = [];

createAtmosphere(id('atmos'));
const telemetry = createTelemetry(document.querySelector('.readouts'));
const envChip = createChip(id('env-chip'));
const avatar = createAvatar(id('avatar'));
const ocean = createOcean(id('ocean'), {
  onSpecies: (codes) => {
    id('species-tags').textContent = codes.length
      ? codes.map((code) => specimenNames[code] ? `${code} · ${specimenNames[code]}` : code).join(' / ')
      : 'No specimen signals in this scan.';
  },
  onFaction: (kind, faction, anchor) => {
    if (kind === 'select') playClick('select', { M: -.45, C: 0, H: .45 }[faction]);
    atlas.external(kind, faction, anchor);
  },
  onFrame: (project) => envChip.link(project),
  onLook: (reading) => {
    const value = typeof reading === 'number' ? reading : reading?.heading ?? reading?.azimuth ?? reading?.yaw;
    if (Number.isFinite(value)) id('heading').textContent = `${String(Math.round(((value % 360) + 360) % 360) % 360).padStart(3, '0')}°`;
  },
});

const atlas = createAtlas({
  host: id('nexus'),
  rowsRoot: document.querySelector('.trust-list'),
  getState: () => state,
  getZone: () => zoneIndex,
  getReports: () => reports,
  getMetrics: () => getMetrics(state),
  sectorName: (index) => OCEAN_SECTORS[index],
  onFocus: (faction) => ocean.setHighlight(faction),
  onSpecimen: () => { if (!state.gameOver) setOperator('scan'); },
});

function setOperator(mode, resting = false) {
  clearTimeout(operatorTimer);
  avatar.setMode(mode);
  id('avatar-shell').dataset.mode = mode;
  id('avatar-state').textContent = modeLabels[mode];
  if (mode === 'offline' || mode === 'idle' || resting) return;
  operatorTimer = setTimeout(() => {
    const lowTrust = Math.min(...Object.values(state.trust)) <= 2;
    setOperator(lowTrust ? 'alert' : 'idle', true);
  }, 2700);
}

function notice(message, severity = 'normal') {
  id('notice').textContent = message;
  id('notice').dataset.severity = severity;
}
let pendingViewReset = false;
let pendingTurnFeedback = false;
function refreshScene(resetView = false) {
  pendingViewReset ||= resetView;
  const sector = OCEAN_SECTORS[zoneIndex];
  const target = code(zoneIndex);
  id('scene-code').textContent = target;
  id('scene-zone').textContent = sector;
  id('map-target').textContent = target;
  id('nav-zone').textContent = `Sector ${pad(zoneIndex + 1)} / 10`;
  mapButtons.forEach((button, index) => button.setAttribute('aria-pressed', String(index === zoneIndex)));
  afterFeedbackPaint('scene', () => {
    const resetView = pendingViewReset;
    pendingViewReset = false;
    ocean.update({
    zoneIndex, baseIndex, zone: state.zones[zoneIndex], zones: state.zones, turn: state.turn, resetView,
    metrics: getMetrics(state), trust: { ...state.trust }, fish: { ...state.fish },
    });
    if (pendingTurnFeedback) {
      pendingTurnFeedback = false;
      afterFeedbackPaint('turn-feedback', () => {
        // All queued scene/readout work has completed before effects begin.
        try {
          let effects;
          ocean.signal('settle', zoneIndex, (elapsed, done) => {
            if (!effects && !done) effects = [envChip.settle(),
              prepareTurnAnimation([id('turn-flash')], 'active'),
              prepareTurnAnimation([id('cycle')], 'bump')];
            for (const effect of effects ?? []) {
              if (done) effect.finish(); else effect.seek(elapsed);
            }
          });
        } finally { unlockSettle(); }
      });
    }
  });
}

function refreshReadouts() {
  const zone = state.zones[zoneIndex];
  const metrics = getMetrics(state);
  const firstDay = (state.turn - 1) * TURN_DAYS + 1;
  const values = {
    cycle: pad(state.turn), days: `DAYS ${pad(firstDay)}–${pad(firstDay + TURN_DAYS - 1)}`,
    ap: state.ap, 'compute-value': zone.computePower,
    temperature: decimal(zone.temperature, 1), oxygen: decimal(zone.oxygen), fouling: decimal(zone.foulingLoad),
    pressure: decimal(zone.fishingPressure), service: decimal(metrics.serviceIndex, 1).replace(/\.0$/, ''),
    'service-target': `/ ${decimal(metrics.serviceDemand, 1).replace(/\.0$/, '')} ASKED`,
    food: decimal(metrics.foodSupply, 2), 'food-target': metrics.foodWaived ? 'PAUSED' : `/ ${decimal(metrics.foodDemand, 2)} ASKED`,
  };
  for (const [key, value] of Object.entries(values)) {
    const element = id(key);
    if (element.textContent !== String(value)) element.textContent = value;
  }
  for (const [faction, trust] of Object.entries(state.trust)) {
    const row = id(`trust-${faction}`).closest('.trust-row');
    if (row.dataset.trust === String(trust)) continue;
    row.setAttribute('aria-label', `${factions[faction]}, trust ${trust} out of 10`);
    paintTrust(row, trust);
    id(`trust-${faction}`).textContent = trust;
  }
  const frozen = state.gameOver;
  const noCompute = state.ap < ACTION_COSTS.compute || frozen;
  id('compute-minus').disabled = noCompute || zone.computePower <= 0;
  id('compute-plus').disabled = noCompute || zone.computePower >= 100;
  for (const action of ['clean', 'replace', 'redirect']) id(action).disabled = frozen || state.ap < ACTION_COSTS[action];

  const sent = state.suggestion?.submittedTurn === state.turn;
  id('suggest').disabled = frozen || sent || isRestricted(state, zoneIndex);
  const restriction = state.activeRestriction.find(r => r.global && r.expiresTurn >= state.turn);
  const pauseTurns = restriction ? restriction.expiresTurn - state.turn + 1 : 0;
  id('suggest').classList.toggle('is-fishing-paused', pauseTurns > 0);
  id('suggest-price').textContent = pauseTurns ? `${pauseTurns} ${pauseTurns === 1 ? 'TURN' : 'TURNS'}` : sent ? 'SENT' : '0 AP';
  id('suggest').querySelector('.tile-name').textContent = pauseTurns ? 'FISHING PAUSED' : 'Advise for H';
  id('suggest').querySelector('.tile-sub').textContent = pauseTurns ? 'ALL SECTORS' : 'pause fishing everywhere';
  id('suggest').querySelector('.glyph').textContent = pauseTurns ? 'Ⅱ' : '⌁';
  // after a collapse the Next Turn button becomes the hand-over: it boots the next KLVN iteration
  const nextName = `KLVN-${pad((player?.run ?? 0) + 1)}`;
  id('settle').disabled = false;
  id('settle').classList.toggle('ended', frozen);
  id('settle-next').textContent = nextName;
  id('settle').setAttribute('aria-label', frozen ? `Start ${nextName}` : 'Next turn');
  id('settle').title = frozen ? `Start ${nextName}` : 'Next turn';
  paintCompute(zone.computePower);
  id('action-target').textContent = `${code(zoneIndex)} · ${OCEAN_SECTORS[zoneIndex]}`;
  const connection = document.querySelector('.connection');
  if (connection.dataset.frozen !== String(frozen)) {
    connection.innerHTML = frozen ? '<i></i> UPLINK LOST' : '<i></i> UPLINK ACTIVE';
    connection.dataset.frozen = String(frozen);
  }
  document.querySelector('.connection').classList.toggle('lost', frozen);
  afterFeedbackPaint('readout-art', () => {
    const currentZone = state.zones[zoneIndex];
    const currentMetrics = getMetrics(state);
    telemetry.update(currentZone, currentMetrics);
    envChip.update(currentZone, currentMetrics, zoneIndex);
    atlas.refresh();
  });
  refreshBudget();
  refreshSeason();
}

function refreshBudget() {
  const spent = state.pendingActions.reduce((total, action) => total + action.cost, 0);
  const tank = id('ap-tank');
  const pct = (points) => `${Math.max(0, Math.min(100, points))}%`;
  tank.style.setProperty('--ap', pct(state.ap));
  tank.style.setProperty('--ghost', pct(state.ap + spent));
  const dial = tank;
  dial.dataset.low = state.ap < 15 ? 'yes' : 'no';
  if (dial.dataset.ap !== String(state.ap)) {
    dial.dataset.ap = state.ap;
    dial.classList.remove('slosh');
    void dial.offsetWidth;
    dial.classList.add('slosh');
  }
  const undo = id('undo');
  undo.disabled = !undoStack.length || state.gameOver;
  id('undo-count').textContent = undoStack.length;
  undo.title = undoStack.length ? `Undo: ${undoStack.at(-1).message} (Ctrl+Z)` : 'Nothing to undo this cycle';
  afterFeedbackPaint('forecast', renderForecast);
}

function renderForecast() {
  const list = id('forecast-list');
  if (!undoStack.length) {
    list.innerHTML = '<li class="forecast-empty">Choose an intervention — its ripple through the next two turns appears here.</li>';
    return;
  }
  list.innerHTML = undoStack.slice().reverse().map(({ forecast: f }, index) => `
    <li class="forecast-row${index === 0 ? ' is-new' : ''}" data-kind="${f.kind}">
      <span class="forecast-title"><b>${f.zone}</b>${f.title}</span>
      <span class="forecast-steps">${[f.now, f.t1, f.t2].map((step) => `<span>${step.map(renderEffect).join('')}</span>`).join('')}</span>
    </li>`).join('');
}

function renderEffect(e) {
  if (e.note) return `<span class="fx fx-note${e.warn ? ' warn' : ''}">${e.warn ? '⚠ ' : ''}${e.note}</span>`;
  const arrow = (e.dir > 0 ? '▲' : '▼').repeat(e.big ? 2 : 1);
  const verb = `${e.dir > 0 ? 'rises' : 'falls'}${e.big ? ' sharply' : ''}`;
  const tip = `${e.stat} ${verb}${e.value ? ` (${e.value})` : ''}${e.chance ? ` — ${e.chance} chance` : ''}`;
  return `<span class="fx ${e.tone}" title="${tip}"><em>${e.stat}</em><b class="${e.big ? 'big' : ''}" aria-label="${verb}">${arrow}</b>${e.chance ? `<small>${e.chance}</small>` : ''}</span>`;
}

function refreshSeason() {
  const week = (state.turn - 1) % YEAR_TURNS;
  const season = SEASONS[seasonOf(state.turn)];
  id('season-hand').setAttribute('transform', `rotate(${week / YEAR_TURNS * 360} 22 22)`);
  id('season-label').textContent = `${season.name} ${season.temp}°`;
  document.body.dataset.season = season.name.toLowerCase();
}

function changeView(nextZone, nextBase) {
  if (nextZone === zoneIndex && nextBase === baseIndex) return;
  zoneIndex = (nextZone + OCEAN_SECTORS.length) % OCEAN_SECTORS.length;
  baseIndex = (nextBase + OBSERVATION_BASES.length) % OBSERVATION_BASES.length;
  refreshScene();
  refreshReadouts();
  if (!state.gameOver) setOperator('scan');
}

function togglePanel(panel, toggle) {
  panel.hidden = !panel.hidden;
  toggle.setAttribute('aria-expanded', String(!panel.hidden));
}

function takeAction(type, options, mode) {
  const snapshot = structuredClone(state);
  const result = applyAction(state, type, zoneIndex, options);
  notice(result.message, result.ok ? 'normal' : 'error');
  if (result.ok) {
    undoStack.push({ snapshot, message: result.message, zoneIndex, forecast: describeAction(type, snapshot, state, zoneIndex, options) });
    refreshReadouts();
    if (type === 'redirect' || type === 'compute') refreshScene();
    ocean.signal(type, zoneIndex);
    setOperator(mode);
  }
  return result.ok;
}

const dialog = id('modal');
const dialogBody = id('modal-content');
const records = createRecords();
let player = null;
let registering = false;
const escapeHtml = (text) => String(text).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

function openDialog(title, body) {
  id('modal-title').textContent = title;
  dialogBody.innerHTML = body;
  if (!dialog.open) dialog.showModal();
  dialogBody.scrollTop = 0;
}

function undoAction() {
  const last = undoStack.pop();
  if (!last || state.gameOver) return;
  state = last.snapshot;
  refreshScene();
  refreshReadouts();
  notice(`Reverted · ${last.message} AP returned.`);
  ocean.signal('compute', last.zoneIndex);
  setOperator('tune');
}

function editShell() {
  const zone = state.zones[zoneIndex];
  let material = SELECTABLE_SHELLS.includes(zone.shellMaterial) ? zone.shellMaterial : SELECTABLE_SHELLS[0];
  openDialog(`Replace shell · ${code(zoneIndex)}`, `
    <div class="shell-picker">
    ${shellChoices(zone, state.pendingMaintenance)}
    <div id="shell-details" aria-live="polite">${shellDetails(zone, state.pendingMaintenance, material)}</div>

    <button class="primary" type="button" id="shell-confirm">Replace · 45 AP</button></div>`);
  dialogBody.querySelectorAll('.shell-choice').forEach((button) => {
    button.addEventListener('click', () => {
      material = button.dataset.material;
      dialogBody.querySelectorAll('.shell-choice').forEach((choice) => choice.setAttribute('aria-pressed', String(choice === button)));
      id('shell-details').innerHTML = shellDetails(zone, state.pendingMaintenance, material);
    });
  });
  id('shell-confirm').addEventListener('click', () => {
    if (takeAction('replace', { material }, 'renew')) dialog.close();
  });
}

function divertVessel() {
  const targetZone = zoneIndex;
  const zone = state.zones[targetZone];
  const ship = ['trawler','small','cargo'].find(k=>zone.fleet[k]>0);
  const queued=(state.reroutes??[]).some(r=>r.from===targetZone && r.turn===state.turn+1);
  openDialog('Influence', `<div class="signal-choices">
    <button class="signal-choice" id="signal-spoof" ${!ship||queued?'disabled':''} aria-label="Spoof vessel">${signalArt('spoof')}<b>Spoof vessel</b><i aria-hidden="true">↗</i></button>
    <button class="signal-choice" id="signal-lure" ${canLure(state,targetZone)?'':'disabled'} aria-label="Lure fish">${signalArt('lure')}<b>Lure fish</b><i aria-hidden="true">↙</i></button>
    </div><div class="divert-stage" id="divert-stage"></div>`);
  let game=null;
  dialog.addEventListener('close',()=>game?.stop(),{once:true});
  function showFailure(mode) {
    game?.stop();
    dialogBody.innerHTML = `<div class="signal-failure" role="status" aria-label="Signal failed">
      <svg viewBox="0 0 180 160" aria-hidden="true">
        <circle cx="90" cy="80" r="62" fill="#f6c2dc" opacity=".45"/>
        <path d="M22 32V18h14M144 18h14v14M22 128v14h14M144 142h14v-14" fill="none" stroke="#14151c"/>
        <g class="signal-failure-cross" stroke-linejoin="miter">
          <path d="M57 36l33 33 33-33 14 14-33 33 33 33-14 14-33-33-33 33-14-14 33-33-33-33z" fill="#14151c" transform="translate(3 3)"/>
          <path d="M57 36l33 33 33-33 14 14-33 33 33 33-14 14-33-33-33 33-14-14 33-33-33-33z" fill="#e0359a" stroke="#14151c" stroke-width="1.5"/>
        </g>
      </svg>
    </div>`;
    const failurePanel = dialogBody.querySelector('.signal-failure');
    let stopFailure;
    let soundFrame = requestAnimationFrame(() => {
      soundFrame = requestAnimationFrame(() => {
        if (dialog.open && failurePanel.isConnected) stopFailure = playFeedback(mode === 'lure' ? 'lureFailure' : 'spoofFailure');
      });
    });
    dialog.addEventListener('close', () => { cancelAnimationFrame(soundFrame); stopFailure?.(); }, { once: true });
    const timer=setTimeout(()=>dialog.close(),1400);
    dialog.addEventListener('close',()=>clearTimeout(timer),{once:true});
  }

  id('signal-lure').addEventListener('click',()=>{
    if(!canLure(state,targetZone)) return;
    dialogBody.querySelector('.signal-choices').hidden=true;
    game=playDivert(id('divert-stage'),{
      ship:'small', mode:'lure', theme:themeFor(targetZone), from:'OPEN SEA', to:code(targetZone),
      reduceMotion:window.matchMedia('(prefers-reduced-motion: reduce)').matches,
      onDone(hit){
        const ok = takeAction('lure',hit?{}:{miss:true},'uplink');
        game?.stop();
        if(hit) {
          dialog.close();
          if (ok) showInfluenceFeedback(id('viewport'), 'lure', code(targetZone));
        } else showFailure('lure');
      }
    });
  });
  id('signal-spoof').addEventListener('click',()=>{
    dialogBody.querySelector('.signal-choices').hidden=true;
    game=playDivert(id('divert-stage'),{
      ship, theme:themeFor(targetZone), from:code(targetZone), to:'OPEN SEA',
      reduceMotion:window.matchMedia('(prefers-reduced-motion: reduce)').matches,
      onDone(hit){
        const ok=takeAction('redirect',hit?{ship}:{ship,miss:true},'divert');
        if(hit&&ok){
          game?.stop();
          dialog.close();
          showInfluenceFeedback(id('viewport'), 'spoof', code(targetZone));
        }else if(!hit) showFailure('spoof'); else dialog.close();
      }
    });
  });
}

// Advise for H: a dice roll. The die carries as many "H agrees" faces as the odds allow (out of six);
// the real outcome uses the exact percentage. A roll is fixed for the turn, so undo + reroll lands the same.
let advisoryRoll = null;
const DIE_VIEW = [[0, 0], [0, -90], [0, -180], [0, 90], [-90, 0], [90, 0]];
function confirmSuggestion() {
  if (isRestricted(state, zoneIndex)) return;
  const probability = Math.min(90, Math.max(10, 35 + 8 * state.trust.H));
  const good = Math.min(5, Math.max(1, Math.round((probability / 100) * 6)));
  const face = (i) => i < good
    ? '<span class="die-face yes"><b>H</b><i>✓</i></span>'
    : '<span class="die-face no"><i>✕</i></span>';
  openDialog('Advise for H · All sectors', `<div class="dice" id="dice">
    <div class="dice-rate"><strong>${probability}<small>%</small></strong></div>
    <div class="dice-stage"><div class="die is-idle" id="die">${Array.from({ length: 6 }, (_, i) => face(i)).join('')}</div><i class="dice-shadow"></i></div>
    <div class="dice-burst" aria-hidden="true">${Array.from({ length: 28 }, (_, i) => `<i style="--a:${(i * 360 / 28 + (i % 3) * 7).toFixed(0)}deg;--d:${90 + (i * 37) % 80}px;--s:${4 + (i % 4) * 3}px"></i>`).join('')}<b></b><b></b><b></b></div>
    <p class="dice-stamp" id="dice-stamp" aria-live="polite"></p>
    <button class="primary" type="button" id="dice-roll">Roll ▸</button>
  </div>`);
  const die = id('die');
  const box = id('dice');
  const stamp = id('dice-stamp');
  const button = id('dice-roll');
  let stopResult;
  let dismissed = false;
  dialog.addEventListener('close', () => { dismissed = true; stopResult?.(); }, { once: true });
  let rolled = false;
  const roll = () => {
    if (rolled) { dialog.close(); return; }
    rolled = true;
    button.disabled = true;
    const reuse = advisoryRoll && advisoryRoll.turn === state.turn && true;
    const accepted = reuse ? advisoryRoll.accepted : Math.random() * 100 < probability;
    const duration = accepted ? (reuse ? advisoryRoll.duration : Math.random() < 0.5 ? 1 : 2) : 0;
    advisoryRoll = { turn: state.turn, zoneIndex, accepted, duration };
    const pool = accepted ? [...Array(good).keys()] : [...Array(6 - good).keys()].map((i) => i + good);
    const [rx, ry] = DIE_VIEW[pool[Math.floor(Math.random() * pool.length)]];
    die.classList.remove('is-idle');
    void die.offsetWidth;
    box.classList.add('is-rolling');
    die.style.transform = `rotateX(${rx + 720 + 360 * Math.floor(Math.random() * 2)}deg) rotateY(${ry + 1080}deg)`;
    setTimeout(() => {
      box.classList.remove('is-rolling');
      box.classList.add(accepted ? 'is-yes' : 'is-no');
      if (!dismissed && dialog.open && box.isConnected) stopResult = playFeedback(accepted ? 'diceSuccess' : 'diceFailure');
      stamp.innerHTML = accepted ? `<span class="pause-award">FISHING PAUSED<b>${duration === 1 ? 'NEXT TURN' : 'NEXT 2 TURNS'}</b></span>` : 'H DECLINES';
      takeAction('suggest', { outcome: accepted, duration }, 'uplink');
      button.textContent = 'OK';
      button.disabled = false;
      if (!dismissed && dialog.open && box.isConnected) button.focus();
    }, 1750);
  };
  button.addEventListener('click', roll);
  die.addEventListener('click', () => { if (!rolled) { playClick('roll'); roll(); } });
}

function fieldGuide() {
  openDialog('Field guide', `
    <p>You are KLVN, a neutral AI operating a shared ocean. Keep the trust of Human Systems, Mobile Life, and the Ecological Community above zero.</p>
    <h3>Observe</h3>
    <p>Drag to turn the plate in its plane and scroll or pinch to zoom. Press <kbd>A</kbd> / <kbd>D</kbd> for the neighboring sector. The three large basins are the factions — M mobile life, C ecological community, H human systems; hover one to read its index, click to pin it. Press <kbd>M</kbd> to toggle the sector map. With the observation field focused, press <kbd>Tab</kbd> for notes. The toolbar offers the same controls.</p>
    <p>Heat, oxygen, and attached organisms shape the pigment channels. Follow the traces for mobile life, vessel traffic, and equipment activity.</p>
    <h3>Intervene</h3>
    <p>Each cycle begins with <strong>100 AP</strong>. Adjust each sector's Offering (compute power) independently in steps of ten. Higher setpoints can meet service demand and add heat. Clean or replace the shell to clear device fouling. Divert one vessel at a time, or send a free fishing advisory for the next cycle. Nothing is final until you settle: use <strong>Undo</strong> (or <kbd>Ctrl</kbd> + <kbd>Z</kbd>) to take back interventions one at a time and recover their AP.</p>
    <h3>Next turn</h3>
    <p>Every turn advances the sea by one cycle. Fish feed and migrate, water conditions change, and each faction independently evaluates the cycle. Track service and food against their demands, and open the settlement log for fleet, ecological and trust results.</p>`);
}

function lossTable(losses) {
  const types = Object.keys(lossLabels);
  const rows = Object.entries(losses).filter(([, values]) => types.some((type) => values[type] > 0));
  if (!rows.length) return '<p>No recorded losses.</p>';
  return `<div class="loss-scroll"><table class="loss-table"><thead><tr><th scope="col">Species</th>${types.map((type) =>
    `<th scope="col">${lossLabels[type]}</th>`).join('')}</tr></thead><tbody>${rows.map(([species, values]) =>
    `<tr><th scope="row">${speciesLabels[species] ?? species}</th>${types.map((type) =>
      `<td>${values[type] ? decimal(values[type], 2) : '–'}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
}

function reportEntry(report, latest) {
  const { metrics } = report;
  const reasons = report.trustChanges.map(({ faction, after, delta, reasons }) => {
    const suffix = delta ? ` (${delta > 0 ? '+' : '−'}${Math.abs(delta)})` : '';
    return `<li><strong>${factions[faction]} ${after}/10${suffix}</strong>${reasons.length ? ` · ${reasons.join(' · ')}` : ''}</li>`;
  }).join('');
  const actions = report.actions.map((action) => `<li>${action.message}</li>`).join('');
  const cooling = report.thermalEvents.map((event) => `<li>${event.message}</li>`).join('');
  const thermalWarnings = report.thermalWarnings.length
    ? `<p>Cooling queued for ${report.thermalWarnings.map(code).join(', ')}.</p>` : '';
  return `<details ${latest ? 'open' : ''}>
    <summary>Cycle ${pad(report.turn)} · H ${report.trust.H} / M ${report.trust.M} / C ${report.trust.C}</summary>
    <p>Service ${decimal(metrics.serviceIndex, 1)} / ${decimal(metrics.serviceDemand, 1)} required · Food ${metrics.foodWaived ? 'PAUSED' : `${decimal(metrics.foodSupply, 2)} / ${decimal(metrics.foodDemand, 2)} required`}</p>
    <ul>${reasons}</ul>
    ${actions || cooling ? `<h3>Operations</h3><ul>${actions}${cooling}</ul>` : ''}
    ${thermalWarnings}
    ${report.suggestion ? `<p>${report.suggestion.message}</p>` : ''}
    <details><summary>Population and fleet</summary>
      <p>Mobile life · Population ${decimal(metrics.mPopulation * 100)}% · Habitat ${decimal(metrics.mHabitat * 100)}%</p>
      <p>Ecological community · Detritus ${decimal(metrics.avgOrganic, 1)} · Phytoplankton ${decimal(metrics.avgPhyto, 1)} · Low-oxygen sectors ${metrics.lowOxygenZones}/10</p>
      <p>All-sector fish abundance · ${Object.entries(report.fish).map(([key, amount]) => `${speciesLabels[key]} ${decimal(amount, 1)}`).join(' · ')}</p>
      <p>${code(zoneIndex)} vessels · ${Object.entries(report.zones[zoneIndex].fleet).map(([key, amount]) => `${shipLabels[key]} ${amount}`).join(' · ')}</p>
    </details>
    <details><summary>All-sector species ledger</summary>${lossTable(report.losses.bySpecies)}</details>
    <details><summary>${code(zoneIndex)} species ledger · ${OCEAN_SECTORS[zoneIndex]}</summary>${lossTable(report.zones[zoneIndex].losses)}</details>
  </details>`;
}

function openLog() {
  openDialog('Settlement log', reports.length
    ? reports.map((report, index) => reportEntry(report, index === 0)).join('')
    : '<p>Settle your first cycle to see its trust evaluation, operations, and ecological losses.</p>');
}

// ───────── record mode: photo + name per run, in-memory scoreboard ─────────
// Start screen: the next iteration grows its portrait with FACELESS (camera optional), then begins.
function registerOperator() {
  const run = records.nextRun();
  registering = true;
  dialog.classList.add('is-register');
  // the sea and every console animation stop while the avatar studio is up: the studio gets the whole machine
  ocean.pause(true);
  document.body.classList.add('scene-paused');
  const chip = (k, label) => `<span class="fx-gesture" data-g="${k}">${label}</span>`;
  openDialog('Create Avatar', `<div class="reg" id="reg">
    <div class="fx-stage">
      <canvas id="fx-avatar" width="480" height="480" aria-label="Live portrait"></canvas>
      <span class="fx-lock" id="fx-lock">DEMO</span>
      <div class="fx-cam" id="fx-cam" hidden><canvas id="fx-cam-view" width="120" height="90" aria-hidden="true"></canvas></div>
      <i class="fx-flash" id="fx-flash" aria-hidden="true"></i>
      <span class="fx-snapped" aria-hidden="true">SNAPPED</span>
    </div>
    <div class="reg-form">
      <span class="eyebrow">Iteration · Run ${pad(run)}</span>
      <strong class="reg-name" id="reg-name">KLVN-${pad(run)}</strong>
      <div class="fx-styles" role="group" aria-label="Portrait style">
        <button type="button" data-style="print"><canvas width="44" height="44"></canvas><span>Print</span></button>
        <button type="button" data-style="noise"><canvas width="44" height="44"></canvas><span>Noise</span></button>
      </div>
      <div class="fx-tools">
        <button type="button" class="fx-tool" id="fx-camera">◉ Camera</button>
        <button type="button" class="fx-tool" id="fx-snap" aria-pressed="false" title="Snap (Space)">Snap</button>
        <button type="button" class="fx-tool" id="reg-shuffle" title="Another one (N)" aria-label="Another one">↻</button>
      </div>
      <div class="fx-gestures" aria-label="Camera gestures">${chip('mouth', 'open mouth · snap')}${chip('shake', 'shake head · another')}${chip('eyes', 'close eyes · style')}${chip('wave', 'wave · static')}</div>
      <p class="fx-status" id="fx-status" role="status" aria-live="polite"></p>
      <div class="reg-actions"><button type="button" class="primary" id="reg-go">Begin ▸</button></div>
    </div>
  </div>`);
  const root = id('reg');
  // the camera image is never shown: only the tracked points, huge, across the whole screen behind the card
  const dots = document.createElement('canvas');
  dots.className = 'fx-dots';
  dots.setAttribute('aria-hidden', 'true');
  dialog.prepend(dots);
  const faceless = createFaceless({
    dots, curtainHost: dialog,
    root, avatar: id('fx-avatar'), cam: id('fx-cam'), camView: id('fx-cam-view'), lock: id('fx-lock'), flash: id('fx-flash'),
    status: id('fx-status'), camButton: id('fx-camera'), snap: id('fx-snap'), reroll: id('reg-shuffle'),
    styleButtons: [...root.querySelectorAll('.fx-styles button')],
    gestures: Object.fromEntries([...root.querySelectorAll('.fx-gesture')].map((el) => [el.dataset.g, el])),
  });
  let leaving = false;
  const begin = async () => {
    if (leaving) return;
    leaving = true;
    player = { run, photo: faceless.snapshot(336), name: `KLVN-${pad(run)}` };
    faceless.destroy();
    // transit back to the sea: the curtain covers the studio closing and the sea waking up again
    const curtain = showCurtain(document.body, { title: `Waking ${player.name}`, lines: ['Portrait saved', 'Sea online', 'Self-learning'] });
    await painted();
    curtain.step(0);
    dots.remove();
    registering = false;
    dialog.classList.remove('is-register');
    dialog.close();
    document.body.classList.remove('scene-paused');
    ocean.pause(false);
    showPlayer();
    await painted();
    curtain.step(1);
    await curtain.done(900);
    selfTrain();
  };
  id('reg-go').addEventListener('click', begin);
  id('reg-go').focus();
}
dialog.addEventListener('cancel', (event) => { if (registering) event.preventDefault(); });

// KLVN teaches itself the console before every run — short, first-person, a little shy.
function selfTrain() {
  setOperator('scan');
  runTutorial({
    name: player.name,
    photo: player.photo,
    steps: [
      { target: '.viewport', say: 'Oh… I\'m awake? So much blue. Is this… a sea? Mine? Let me look around. Drag. A / D.' },
      { target: '#env-chip', say: 'My senses! Pink means ouch.' },
      { target: '.trust', say: 'H, M, C. They trust me a bit. I want to keep it that way.' },
      { target: '.budget', say: "That's my energy. Oops? ↶ takes it back." },
      { target: '.action-list', say: 'My hands! Each one uses a little energy.' },
      { target: '.forecast', say: 'I can peek ahead. Now, next, and after.' },
      { target: '#settle', say: 'All done? Push the big arrow. Time goes on.' },
      { target: '.trust-list', say: "Don't let anyone's trust drop to zero!" },
    ],
    onDone: () => { setOperator('idle'); notice(`${player.name} online.`); },
  });
}

function showPlayer() {
  document.querySelector('.avatar-id').textContent = player ? player.name.toUpperCase() : 'KLVN';
  const photo = id('player-photo');
  photo.hidden = !player;
  if (player) photo.src = player.photo;
}

function scoreboard(current) {
  const list = records.ranked();
  if (!list.length) return '<p class="board-empty">No runs recorded yet.</p>';
  return `<ol class="board">${list.map((entry, index) => `<li class="${entry === current ? 'is-current' : ''}">
    <span class="board-rank">${pad(index + 1)}</span>
    <img src="${entry.photo}" alt="">
    <span class="board-name">${escapeHtml(entry.name)}<small>RUN ${pad(entry.run)}</small></span>
    <span class="board-trust">${['H', 'M', 'C'].map((f) => `<i data-f="${f}" class="${entry.defeated.includes(f) ? 'out' : ''}" title="${factions[f]} ${entry.trust[f]}/10">${f}<b>${entry.trust[f]}</b></i>`).join('')}</span>
    <span class="board-cycle"><small>CYCLE</small>${pad(entry.cycles)}</span>
  </li>`).join('')}</ol>`;
}

function openRecords() {
  openDialog('Records', scoreboard(null));
}

function showGameOver() {
  const who = player ?? { run: records.nextRun(), seed: 1, photo: portrait(1), name: `KLVN-${pad(records.size + 1)}` };
  const entry = records.add({
    ...who, cycles: state.turn, trust: { ...state.trust },
    trustTotal: Object.values(state.trust).reduce((a, b) => a + b, 0), defeated: state.defeated.slice(),
  });
  id('records-count').textContent = records.size;
  const rank = records.ranked().indexOf(entry) + 1;
  openDialog('Records', `<p class="board-verdict"><b>${state.defeated.map((f) => `<i data-f="${f}">${f}</i>`).join('')} → 0</b><span>${escapeHtml(entry.name)} · CYCLE ${pad(state.turn)} · #${rank}</span></p>
    ${scoreboard(entry)}
    <div class="choice-grid"><button class="primary" type="button" id="final-log">Settlement log</button><button class="primary" type="button" id="fresh-start">Next operator ▸</button></div>`);
  id('final-log').addEventListener('click', openLog);
  id('fresh-start').addEventListener('click', resetGame);
}

// Guard the state/render transaction, independently of decorative animation.
let settleLocked = false;
let settleReadyAt = 0;
function lockSettle() {
  settleLocked = true;
  id('settle').classList.add('is-busy');
  id('settle').setAttribute('aria-busy', 'true');
}
function unlockSettle() {
  settleReadyAt = performance.now();
  settleLocked = false;
  id('settle').classList.remove('is-busy');
  id('settle').removeAttribute('aria-busy');
}

function settleCycle(event) {
  // Discard input generated while busy even if the browser dispatches it later.
  if (settleLocked || (event && event.timeStamp < settleReadyAt)) return;
  lockSettle();
  if (state.gameOver) { try { resetGame(); } finally { unlockSettle(); } return; }
  let report;
  try { report = endTurn(state); }
  catch (error) { unlockSettle(); throw error; }
  if (!report) { unlockSettle(); return; }
  undoStack = [];
  reports = [report, ...reports].slice(0, 52);
  pendingTurnFeedback = true;
  refreshReadouts();
  refreshScene();
  if (state.gameOver) {
    setOperator('offline');
    notice(`Cycle ${pad(report.turn)} closed. The simulation has ended.`, 'error');
    showGameOver();
    return;
  }
  const turned = seasonOf(state.turn) !== seasonOf(report.turn);
  const feedback = turned ? `${SEASONS[seasonOf(state.turn)].name.toLowerCase().replace(/^./, (c) => c.toUpperCase())} arrives. The whole sea changes colour.` : report.suggestion?.message ?? report.thermalEvents[0]?.message ??
    (report.thermalWarnings.length ? `Cooling queued for ${report.thermalWarnings.map(code).join(', ')}.` : 'Action budget restored.');
  const warning = report.trustChanges.some((entry) => entry.delta < 0) || report.thermalWarnings.length > 0;
  notice(`Cycle ${pad(report.turn)} settled. ${feedback}`, warning ? 'error' : 'normal');
  setOperator(warning ? 'alert' : 'scan');
}

function resetGame() {
  if (dialog.open) dialog.close();
  state = createGame();
  reports = [];
  undoStack = [];
  advisoryRoll = null;
  zoneIndex = 0;
  baseIndex = 0;
  refreshScene(true);
  refreshReadouts();
  notice('KLVN standing by.');
  setOperator('idle');
  player = null;
  showPlayer();
  registerOperator();
}

function addMapButton(parent, label, description, action) {
  const button = document.createElement('button');
  button.type = 'button';
  button.textContent = label;
  button.title = description;
  button.setAttribute('aria-label', description);
  button.addEventListener('click', action);
  parent.append(button);
  return button;
}
mapButtons = OCEAN_SECTORS.map((sector, index) =>
  addMapButton(id('map-grid'), pad(index + 1), `${code(index)} · ${sector}`, () => changeView(index, baseIndex)));
// Round gauges: AP as a 20-segment ring (5 AP each), compute as a 10-step heat arc.
const polar = (r, deg) => { const a = (deg * Math.PI) / 180; return `${(50 + r * Math.sin(a)).toFixed(2)} ${(50 - r * Math.cos(a)).toFixed(2)}`; };
const arcPath = (r, a0, a1) => `M${polar(r, a0)} A${r} ${r} 0 0 1 ${polar(r, a1)}`;
createApFilm(document.querySelector('#ap-tank .ap-film'));
// AP tank: a square of frosted, iridescent "vellum" water. Remaining AP is the water; AP committed this
// cycle shows as a hatched ghost layer above it that drains away when the turn settles.
const HEAT = ['#3b5bff', '#5a6dff', '#7d80ff', '#9f8cf5', '#c08fe6', '#dc8ad5', '#ef7fc6', '#fb6fba', '#ff5cb8', '#ff3aa3'];
id('compute-ring').innerHTML = HEAT.map((_, i) => { const a = -135 + i * 27; return `<path d="${arcPath(43, a + 2.5, a + 24.5)}"/>`; }).join('');
function paintCompute(power) {
  const ring = id('compute-ring');
  if (ring.dataset.power === String(power)) return;
  ring.dataset.power = String(power);
  [...id('compute-ring').children].forEach((seg, i) => { seg.style.stroke = i < Math.round(power / 10) ? HEAT[i] : ''; });
}
// Trust gauges: each faction is a basin like the ones on the plate. Ten rim segments = trust out of
// ten; the water inside rises and falls with it. A drop shakes the basin, a gain ripples it.
for (const svg of document.querySelectorAll('.trust-svg')) {
  const f = svg.closest('.trust-row').dataset.faction;
  svg.innerHTML = `<defs>
      <clipPath id="tg-clip-${f}"><circle cx="50" cy="50" r="32"/></clipPath>
      <pattern id="tg-dots-${f}" width="3.4" height="3.4" patternUnits="userSpaceOnUse"><circle cx="1.7" cy="1.7" r=".75" class="tg-dot"/></pattern>
    </defs>
    <circle class="tg-orbit" cx="50" cy="50" r="48.5"/>
    <path class="tg-cross" d="M50 95 V100 M0 50 H5 M95 50 H100"/>
    ${Array.from({ length: 10 }, (_, i) => `<path class="tg-seg" d="${arcPath(41.5, -150 + i * 30 + 2.2, -150 + i * 30 + 27.8)}"/>`).join('')}
    <circle class="tg-basin" cx="50" cy="50" r="32"/>
    <g clip-path="url(#tg-clip-${f})">
      <g class="tg-water">
        <path class="tg-wave" d="M-40 0 Q-30 -3.2 -20 0 T0 0 T20 0 T40 0 T60 0 T80 0 T100 0 T120 0 T140 0 V80 H-40 Z"/>
        <rect class="tg-halftone" x="0" y="1" width="100" height="80" fill="url(#tg-dots-${f})"/>
        <path id="tg-path-${f}" class="tg-textpath" d="M-70 12 Q-60 9 -50 12 T-30 12 T-10 12 T10 12 T30 12 T50 12 T70 12 T90 12 T110 12 T130 12 T150 12 T170 12 T190 12 T210 12 T230 12"/>
        <text class="tg-word"><textPath href="#tg-path-${f}">${"TRUST · ".repeat(14)}<animate attributeName="startOffset" from="0" to="0" dur="7s" repeatCount="indefinite"/></textPath></text>
      </g>
      <path class="tg-grid" d="M18 50 H82 M50 18 V82"/>
    </g>
    <circle class="tg-rim" cx="50" cy="50" r="32"/>
    <rect class="tg-mount" x="46" y="94" width="8" height="5"/>`;
}
// The word TRUST drifts along the water surface; once the font is in, measure one "TRUST · "
// so the loop shifts by exactly one word and never jumps.
function tuneTrustWords() {
  for (const text of document.querySelectorAll(".tg-word")) {
    const unit = text.getComputedTextLength() / 14;
    const anim = text.querySelector("animate");
    if (unit > 0) { anim.setAttribute("from", (-unit).toFixed(2)); anim.setAttribute("to", "0"); }
  }
}
requestAnimationFrame(tuneTrustWords);
document.fonts?.ready.then(tuneTrustWords);
function paintTrust(row, trust) {
  row.querySelectorAll('.tg-seg').forEach((seg, i) => seg.classList.toggle('on', i < trust));
  row.querySelector('.tg-water').style.transform = `translateY(${(82 - 64 * trust / 10).toFixed(1)}px)`;
  row.dataset.level = trust <= 2 ? 'bad' : trust <= 4 ? 'warn' : 'ok';
  const prev = Number(row.dataset.trust ?? trust);
  row.dataset.trust = trust;
  if (prev !== trust) {
    row.classList.remove('rise', 'drop');
    void row.offsetWidth;
    row.classList.add(trust < prev ? 'drop' : 'rise');
  }
}
const viewActions = {
  a: () => changeView(zoneIndex - 1, baseIndex),
  d: () => changeView(zoneIndex + 1, baseIndex),
  m: () => togglePanel(id('map'), id('map-toggle')),
};
const buttons = {
  'previous-zone': viewActions.a, 'next-zone': viewActions.d,
  'map-toggle': viewActions.m, 'info-toggle': () => togglePanel(id('observation-info'), id('info-toggle')),
  'compute-minus': () => takeAction('compute', { steps: -1 }, 'tune'),
  'compute-plus': () => takeAction('compute', { steps: 1 }, 'tune'),
  clean: () => takeAction('clean', {}, 'clean'), replace: editShell, redirect: divertVessel, suggest: confirmSuggestion,
  settle: settleCycle, undo: undoAction, 'help-open': fieldGuide, 'report-open': openLog, 'records-open': openRecords, 'modal-close': () => { if (!registering) dialog.close(); },
};
for (const [name, handler] of Object.entries(buttons)) id(name).addEventListener('click', handler);

// Hover demos: each intervention tile swaps its words for a tiny animated diagram of what it does.
const PINS = (x, y, w, h) => [0.2, 0.4, 0.6, 0.8].map((t) => `M${x + w * t} ${y - 5} V${y} M${x + w * t} ${y + h} V${y + h + 5} M${x - 5} ${y + h * t} H${x} M${x + w} ${y + h * t} H${x + w + 5}`).join(' ');
const GROWTH = [[38, 34, 5, 'm'], [52, 46, 4, 'c'], [66, 30, 6, 'm'], [78, 52, 4, 'y'], [46, 58, 5, 'c'], [86, 38, 5, 'm'], [62, 62, 3, 'y'], [72, 42, 3, 'c']];
const DEMOS = {
  clean: `<svg viewBox="10 4 100 80">
    <path class="d-pin" d="${PINS(30, 24, 60, 44)}"/>
    <rect class="d-case" x="30" y="24" width="60" height="44"/>
    <g class="d-growth">${GROWTH.map(([x, y, r, k]) => `<circle class="d-${k}" cx="${x}" cy="${y}" r="${r}"/>`).join('')}
      <path class="d-weed" d="M34 66 q4 -10 0 -16 M40 66 q-3 -8 2 -14 M84 66 q4 -9 -1 -15"/></g>
    <g class="d-scraper"><rect x="-3" y="14" width="6" height="64" rx="1"/><path d="M0 14 V4 H14"/></g>
    <g class="d-spark"><path d="M44 40 l3 -3 m0 6 l-3 -3 m3 3 l3 3 m-3 -3 l3 -3"/><path d="M74 54 l2 -2 m0 4 l-2 -2 m2 2 l2 2 m-2 -2 l2 -2"/></g>
  </svg>`,
  replace: `<svg viewBox="10 4 100 80">
    <rect class="d-core" x="48" y="38" width="24" height="18"/>
    <g class="d-old"><rect class="d-shell old" x="30" y="26" width="60" height="42" rx="6"/>
      ${GROWTH.slice(0, 6).map(([x, y, r, k]) => `<circle class="d-${k}" cx="${x}" cy="${y}" r="${r - 1}"/>`).join('')}</g>
    <g class="d-new"><rect class="d-shell new" x="30" y="26" width="60" height="42" rx="6"/><path class="d-shine" d="M38 32 H60 M38 36 H50"/></g>
    <path class="d-arrow" d="M98 20 v-10 m-4 4 l4 -4 l4 4"/>
  </svg>`,
  redirect: `<svg viewBox="0 0 120 80"><path d="M55 65V35M45 65H65" stroke="currentColor" fill="none"/><circle cx="55" cy="30" r="5" fill="currentColor"/><path d="M42 20Q30 30 42 40M68 20Q80 30 68 40M34 12Q14 30 34 48M76 12Q96 30 76 48" stroke="currentColor" fill="none"/><path d="M85 61q8 -8 16 0q-8 8 -16 0l-5 -4v8z" fill="currentColor"/></svg>`,
  suggest: `<svg viewBox="10 4 100 80">
    <rect class="d-tx" x="12" y="36" width="16" height="22"/><path class="d-tx-pin" d="M20 36 V26 M16 26 H24"/>
    ${[0, 1, 2].map((i) => `<path class="d-wave" style="--i:${i}" d="M34 ${36 - i * 2} q${8 + i * 6} ${11 + i * 2} 0 ${22 + i * 4}"/>`).join('')}
    <g class="d-ship"><path d="M70 50 H104 L98 60 H76 Z"/><path d="M84 50 V34 M84 36 L96 46"/></g>
    <path class="d-net" d="M96 46 l-4 10 h8 z"/>
    ${[0, 1, 2].map((i) => `<rect class="d-catch" style="--i:${i}" x="${74 + i * 10}" y="66" width="7" height="14"/>`).join('')}
    <path class="d-minus" d="M50 18 h10"/>
  </svg>`,
};
for (const [key, svg] of Object.entries(DEMOS)) {
  const demo = document.createElement('span');
  demo.className = `tile-demo demo-${key}`;
  demo.setAttribute('aria-hidden', 'true');
  demo.innerHTML = svg;
  id(key).append(demo);
}
document.addEventListener('keydown', (event) => {
  if (!dialog.open && (event.ctrlKey || event.metaKey) && !event.shiftKey && event.key.toLowerCase() === 'z'
    && !event.target.closest?.('input, textarea, select')) {
    event.preventDefault();
    undoAction();
    return;
  }
  if (dialog.open || event.altKey || event.ctrlKey || event.metaKey || event.repeat) return;
  if (event.key === 'Tab') {
    if (!event.shiftKey && [id('ocean'), document.body].includes(document.activeElement)) {
      togglePanel(id('observation-info'), id('info-toggle'));
    }
    return;
  }
  const action = viewActions[event.key.toLowerCase()];
  if (action) {
    event.preventDefault();
    action();
  }
});

refreshScene();
refreshReadouts();
setOperator('idle');
registerOperator();
