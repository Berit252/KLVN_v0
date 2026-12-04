import { SHELL_MATERIALS } from './materials.js';
import { equipmentEfficiency } from './equipment.js';
import { createEcology, settleEcology } from './ecology.js';
import { SEASONS, YEAR_TURNS, seasonOf } from './sectors.js';
import { FISH_SPECIES, potentialCatch } from './fish.js';

export { FISH_SPECIES };

export const ZONE_COUNT = 10;
export const TURN_DAYS = 7;
export const ACTION_POINTS = 100;
export const ACTION_COSTS = { compute: 15, clean: 25, replace: 45, redirect: 25, lure: 25, suggest: 0 };
export const DIVERT_MISS_COST = 10;
export { SELECTABLE_SHELLS, SHELL_MATERIALS } from './materials.js';

const INITIAL_FISH = { forageFish: 70, reefFish: 45, midSizeFish: 25, largeSizeFish: 10 };
const SHIP_TYPES = { cargo: 'service ship', small: 'small fishing vessel', trawler: 'trawler' };
const FOOD_DEMAND = 0.9;
const EXTERNAL_FOOD_SUPPLY = 0.6;
const LOSS_FIELDS = [
  'naturalDeaths', 'environmentDeaths', 'starvationDeaths', 'predationLoss',
  'fishingLoss', 'lifecycleDeaths', 'lifecycleTransfers',
];
const COUNTER_FIELDS = [
  'hAcuteFoodStreak', 'hFoodLowStreak', 'hServiceDeficitStreak',
  'hServiceAcuteStreak', 'hServiceSurplusStreak', 'hFoodSurplusStreak',
  'mCrisisStreak', 'mHealthyStreak',
  'cOrganicLowStreak', 'cProducerLowStreak', 'cOxygenLowStreak', 'cHealthyStreak',
  'largeFishBreedStreak',
];
const ATTACHED = ['biofilm', 'sponges', 'mussels', 'jellyPolyps'];
const CLEAN_REMOVAL = [10, 3, 4, 2];
const THERMAL_TRIGGER = 22.5;
const THERMAL_DERATE = 10;

const clamp = (value, min = 0, max = 100) => Math.min(max, Math.max(min, value));
const sum = (values) => values.reduce((total, value) => total + value, 0);
const fishRecord = (getValue) => Object.fromEntries(FISH_SPECIES.map((species) => [species, getValue(species)]));
const blankLosses = () => Object.fromEntries(LOSS_FIELDS.map((field) => [field, 0]));
const zoneCode = (index) => `Z${String(index + 1).padStart(2, '0')}`;
const demandAt = (turn) => clamp(68 + 0.06 * (turn - 1) + 2.5 * Math.sin(2 * Math.PI * (turn - 1) / 12));
// 16-turn year: four seasons of four turns each (see sectors.js)
const temperatureAt = (turn) => SEASONS[seasonOf(turn)].temp;
const sunlightAt = (turn) => clamp(5 + 2 * Math.sin(2 * Math.PI * (turn - 1) / YEAR_TURNS), 0, 10);

function baselineFleet(index) {
  return { cargo: 3, small: index < 2 ? 2 : 1, trawler: index < 8 ? 1 : 0 };
}

function measureEquipment(zone) {
  zone.occupiedSubstrate = 0.4 * zone.biofilm + 0.5 * zone.sponges + 0.7 * zone.mussels + 0.25 * zone.jellyPolyps;
  zone.availableSubstrate = Math.max(0, zone.substrate - zone.occupiedSubstrate);
  zone.foulingLoad = 0.35 * zone.biofilm + 0.30 * zone.sponges + 0.25 * zone.mussels + 0.10 * zone.jellyPolyps;
  zone.eta = equipmentEfficiency(zone.foulingLoad);
  zone.effectiveCompute = zone.computePower * zone.eta;
}

function measureShipping(zone, restriction) {
  const { cargo, small, trawler } = zone.fleet;
  const baseTraffic = sum(Object.values(baselineFleet(zone.index)));
  const restricted = (Array.isArray(restriction) ? restriction : restriction ? [restriction] : []).some(r => r.global || r.zoneIndex === zone.index);
  zone.protected = restricted;
  zone.shipTraffic = cargo + small + trawler;
  zone.fishingPressure = restricted ? 0 : clamp(4 * trawler + small);
  zone.noise = clamp(1 + 0.1 * (zone.shipTraffic - baseTraffic) + 0.01 * (zone.computePower - 60), 0, 10);
}

function settleEnvironment(zone, { baseTemperature, sunlight }) {
  const target = baseTemperature + 0.04 * (zone.computePower - 60) + 0.03 * Math.max(0, zone.foulingLoad - 25);
  zone.temperature += 0.25 * (target - zone.temperature);
  zone.oxygen = clamp(75 + 0.10 * (zone.phytoplankton - 40) + 0.08 * (zone.seagrass - 35)
    - 0.12 * (zone.organicMatter - 25) - 0.8 * Math.max(zone.temperature - 24, 0));
  zone.sunlight = sunlight;
}

export function createGame() {
  const zones = Array.from({ length: ZONE_COUNT }, (_, index) => {
    const zone = {
      ...createEcology(), index, id: zoneCode(index), computePower: 60, substrate: 50,
      shellMaterial: 'standard', temperature: 18, organicMatter: 25, oxygen: 75, sunlight: 5,
      fleet: baselineFleet(index), fish: fishRecord((species) => INITIAL_FISH[species] / ZONE_COUNT),
      foodRatios: fishRecord(() => 1), thermalPending: false, losses: {},
    };
    measureEquipment(zone);
    measureShipping(zone, null);
    zone.zoneCatch = sum(FISH_SPECIES.map((species) => potentialCatch(species, zone.fishingPressure, zone.fish[species])));
    return zone;
  });
  return {
    zones, turn: 1, ap: ACTION_POINTS, foodDemand: FOOD_DEMAND, foodWaivedUntil: 0,
    fish: { ...INITIAL_FISH }, fishShares: fishRecord(() => zones.map(() => 1 / ZONE_COUNT)),
    fleet: { cargo: 30, small: 12, trawler: 8 }, trust: { H: 7, M: 6, C: 6 },
    counters: Object.fromEntries(COUNTER_FIELDS.map((name) => [name, 0])),
    suggestion: null, activeRestriction: [], reroutes: [], migrations: [], lureHistory: [], pendingActions: [], pendingMaintenance: [],
    systemDamage: false, gameOver: false, defeated: [], lastReport: null,
  };
}

function habitatScore(state, localFish) {
  let capacity = 0;
  let weight = 0;
  for (const [index, zone] of state.zones.entries()) {
    const present = FISH_SPECIES.filter((species) => localFish[index][species] > 0);
    if (!present.length) continue;
    const localWeight = sum(present.map((species) => localFish[index][species]));
    const temperatureFactor = zone.temperature >= 14 && zone.temperature <= 24 ? 1 : 0.5;
    const averageFood = sum(present.map((species) => localFish[index][species] * (zone.foodRatios[species] ?? 1))) / localWeight;
    const minimumFood = Math.min(...present.map((species) => zone.foodRatios[species] ?? 1));
    const foodFactor = 0.75 * averageFood + 0.25 * minimumFood;
    const quality = clamp(zone.oxygen / 55, 0, 1) * temperatureFactor * foodFactor;
    weight += localWeight;
    capacity += localWeight * quality;
  }
  return weight > 0 && sum(Object.values(state.fish)) > 0 ? capacity / weight : 0;
}

export function getMetrics(state, localFish = state.zones.map((zone) => zone.fish)) {
  const { zones, turn, foodDemand } = state;
  const localFoodSupply = sum(zones.map((zone) => zone.zoneCatch));
  const externalFoodSupply = EXTERNAL_FOOD_SUPPLY;
  const foodSupply = localFoodSupply + externalFoodSupply;
  const foodWaived = (state.foodWaivedUntil ?? 0) >= turn;
  return {
    turn, foodDemand, foodSupply, localFoodSupply, externalFoodSupply, foodWaived, serviceDemand: demandAt(turn),
    serviceIndex: clamp(sum(zones.map((zone) => zone.effectiveCompute)) / ZONE_COUNT),
    hFoodRatio: foodDemand > 0 ? foodSupply / foodDemand : 1,
    mPopulation: sum(FISH_SPECIES.map((species) => Math.min(1, state.fish[species] / INITIAL_FISH[species]))) / FISH_SPECIES.length,
    mHabitat: habitatScore(state, localFish),
    avgOrganic: sum(zones.map((zone) => zone.organicMatter)) / ZONE_COUNT,
    avgPhyto: sum(zones.map((zone) => zone.phytoplankton)) / ZONE_COUNT,
    lowOxygenZones: zones.filter((zone) => zone.oxygen < 40).length,
    baseTemperature: temperatureAt(turn), sunlight: sunlightAt(turn),
  };
}

function fail(message) {
  return { ok: false, message };
}

function recordAction(state, type, zone, cost, message) {
  state.ap -= cost;
  const action = { type, zoneIndex: zone.index, cost, message };
  state.pendingActions.push(action);
  return { ok: true, ...action };
}

export function canLure(state, zoneIndex) {
  const z=state.zones[zoneIndex];
  const quarter=Math.floor((state.turn-1)/4);
  const used=(state.lureHistory??[]).filter(r=>r.quarter===quarter);
  return !!z && !state.gameOver && state.ap>=ACTION_COSTS.lure && z.oxygen>=55 && z.zooplankton>=20
    && used.length<2 && !used.some(r=>r.zoneIndex===zoneIndex) && state.fish.forageFish<100;
}

export function applyAction(state, type, zoneIndex, options = {}) {
  if (state.gameOver) return fail('The simulation has ended.');
  if (!Number.isInteger(zoneIndex)) return fail('Select a valid sector and action.');
  const zone = state.zones[zoneIndex];
  if (!zone || !Object.hasOwn(ACTION_COSTS, type)) return fail('Select a valid sector and action.');

  if (type === 'compute') {
    const steps = options.steps ?? 1;
    if (!Number.isInteger(steps)) return fail('Compute is set in steps of ten.');
    const next = clamp(zone.computePower + steps * 10);
    const change = next - zone.computePower;
    const cost = ACTION_COSTS.compute * Math.abs(change) / 10;
    if (!change) return fail('This sector is at its compute limit.');
    if (state.ap < cost) return fail('Insufficient action points.');
    zone.computePower = next;
    measureEquipment(zone);
    measureShipping(zone, state.activeRestriction);
    return recordAction(state, type, zone, cost, `${zone.id} compute set to ${next}. Thermal response settles at cycle close.`);
  }

  const cost = ACTION_COSTS[type];
  if (state.ap < cost) return fail('Insufficient action points.');

  if (type === 'clean') {
    state.pendingMaintenance.push({ zoneIndex, removal: CLEAN_REMOVAL });
    return recordAction(state, type, zone, cost, `${zone.id} shell cleaning queued.`);
  }

  if (type === 'replace') {
    const material = options.material ?? zone.shellMaterial;
    if (!Object.hasOwn(SHELL_MATERIALS, material)) return fail('Select a valid shell material.');
    const { name, removal, substrate } = SHELL_MATERIALS[material];
    const substrateDelta = substrate - SHELL_MATERIALS[zone.shellMaterial].substrate;
    zone.shellMaterial = material;
    state.pendingMaintenance.push({ zoneIndex, removal, substrateDelta });
    return recordAction(state, type, zone, cost, `${zone.id} shell exchange queued · ${name}.`);
  }

  if (type === 'lure') {
    if (!canLure(state, zoneIndex)) return fail('Unavailable');
    if (options.miss) return recordAction(state,type,zone,DIVERT_MISS_COST,'No response');
    state.lureHistory ??= [];
    state.migrations ??= [];
    state.lureHistory.push({zoneIndex, quarter: Math.floor((state.turn-1)/4)});
    state.migrations.push({zoneIndex, turn:state.turn+1, amount:2});
    return recordAction(state,type,zone,cost,'Fish signal sent');
  }
  if (type === 'redirect') {
    const ship = options.ship ?? ['trawler','small','cargo'].find(k=>zone.fleet[k]>0);
    if (!ship || !zone.fleet[ship]) return fail('No vessel');
    if ((state.reroutes??[]).some(r=>r.from===zoneIndex && r.turn===state.turn+1)) return fail('Signal already sent');
    if (options.miss) return recordAction(state,type,zone,DIVERT_MISS_COST,'Signal detected');
    state.reroutes ??= [];
    state.reroutes.push({from:zoneIndex,ship,turn:state.turn+1,expiresTurn:state.turn+1});
    return recordAction(state,type,zone,cost,'Vessel fooled');
  }

  if (state.suggestion?.submittedTurn === state.turn) return fail('One advisory can be sent each cycle.');
  if (isRestricted(state, zoneIndex)) return fail('Global fishing restriction is active.');
  state.suggestion = {
    submittedTurn: state.turn, resolvesTurn: state.turn + 1, zoneIndex,
    probability: clamp(35 + 8 * state.trust.H, 10, 90), status: 'queued',
    outcome: typeof options.outcome === 'boolean' ? options.outcome : undefined,
    duration: options.duration === 1 || options.duration === 2 ? options.duration : undefined,
  };
  return recordAction(state, type, zone, cost, `Global fishing advisory sent. Response due next cycle.`);
}

function finishMaintenance(state) {
  const executed = [];
  for (const { zoneIndex, removal, substrateDelta = 0 } of state.pendingMaintenance) {
    const zone = state.zones[zoneIndex];
    const removed = {};
    for (const [index, species] of ATTACHED.entries()) {
      removed[species] = Math.min(zone[species], removal[index]);
      zone[species] -= removed[species];
    }
    zone.substrate = clamp(zone.substrate + substrateDelta);
    executed.push({ zoneIndex, removed });
  }
  return executed;
}

function reached(counters, name, active, threshold) {
  counters[name] = active ? counters[name] + 1 : 0;
  if (counters[name] < threshold) return false;
  counters[name] = 0;
  return true;
}

function trustResult(state, faction, reasons, recovery, recoveryReason) {
  const before = state.trust[faction];
  const after = clamp(before + (reasons.length ? -1 : Number(recovery)), 0, 10);
  state.trust[faction] = after;
  return { faction, before, after, delta: after - before, reasons: reasons.length ? reasons : recovery ? [recoveryReason] : [] };
}

// Independent service and food channels: combine contributions before clamping.
export function evaluateHTrust(state, { serviceIndex, serviceDemand, hFoodRatio, foodWaived = false }) {
  const c = state.counters;
  for (const key of ['hServiceAcuteStreak', 'hServiceSurplusStreak', 'hFoodSurplusStreak']) c[key] ??= 0;
  const ratio = serviceDemand > 0 ? serviceIndex / serviceDemand : 1;
  const reasons = [];
  let serviceDelta = 0, foodDelta = 0;
  if (reached(c, 'hServiceAcuteStreak', ratio < 0.8, 2)) {
    serviceDelta--; reasons.push('Severe service deficit');
  }
  if (reached(c, 'hServiceDeficitStreak', ratio >= 0.8 && ratio < 1, 3)) {
    serviceDelta--; reasons.push('Sustained service deficit');
  }
  if (reached(c, 'hServiceSurplusStreak', ratio >= 1.1 && serviceDemand > 0, 2)) {
    serviceDelta++; reasons.push('Two cycles of surplus compute service');
  }
  if (foodWaived) {
    c.hAcuteFoodStreak = c.hFoodLowStreak = c.hFoodSurplusStreak = 0;
  } else {
  if (reached(c, 'hAcuteFoodStreak', hFoodRatio < 0.5, 6)) {
    foodDelta--; reasons.push('Severe food shortage');
  }
  if (reached(c, 'hFoodLowStreak', hFoodRatio >= 0.5 && hFoodRatio < 0.8, 8)) {
    foodDelta--; reasons.push('Sustained food shortage');
  }
  if (reached(c, 'hFoodSurplusStreak', hFoodRatio >= 1, 4)) {
    foodDelta++; reasons.push('Four cycles of adequate food');
  }
  }
  const before = state.trust.H;
  const after = clamp(before + serviceDelta + foodDelta, 0, 10);
  state.trust.H = after;
  return { faction: 'H', before, after, delta: after - before, reasons, serviceDelta, foodDelta, foodWaived };
}

function evaluateTrust(state, metrics) {
  const { counters } = state;
  const { hFoodRatio, serviceIndex, serviceDemand, mPopulation, mHabitat, avgOrganic, avgPhyto, lowOxygenZones } = metrics;
  const hResult = evaluateHTrust(state, metrics);
  const mReasons = [];
  const cReasons = [];
  const acutePopulation = mPopulation < 0.30;

  if (acutePopulation) mReasons.push('Severe fish population loss');
  if (reached(counters, 'mCrisisStreak', !acutePopulation && (mPopulation < 0.65 || mHabitat < 0.50), 3)) {
    if (mPopulation < 0.65) mReasons.push('Sustained fish population loss');
    if (mHabitat < 0.50) mReasons.push('Sustained habitat decline');
  }
  const mRecover = reached(counters, 'mHealthyStreak', mPopulation >= 0.80 && mHabitat >= 0.70, 3);

  if (reached(counters, 'cOrganicLowStreak', avgOrganic < 10, 2)) cReasons.push('Sustained detritus shortage');
  if (reached(counters, 'cProducerLowStreak', avgPhyto < 20, 2)) cReasons.push('Sustained producer decline');
  if (reached(counters, 'cOxygenLowStreak', lowOxygenZones >= 4, 2)) cReasons.push('Sustained low oxygen across sectors');
  const damaged = state.zones.filter(z => (z.cleaningStress??0) >= 0.20).length;
  const depleted = state.zones.filter(z => (z.communityIntegrity??1) < 0.45).length;
  const severeDamage = state.zones.filter(z => (z.cleaningImpact??0) >= 0.45).length >= 2;
  counters.cDamageStreak ??= 0;
  if (severeDamage) cReasons.push('Severe community removal');
  if (reached(counters,'cDamageStreak',!severeDamage && (damaged >= 3 || depleted >= 3),2)) cReasons.push('Sustained community damage');
  const cRecover = reached(counters, 'cHealthyStreak', damaged === 0 && depleted === 0 && !state.zones.some(z=>(z.cleaningImpact??0)>=0.20) && avgOrganic >= 15 && avgPhyto >= 25 && lowOxygenZones === 0, 3);

  return [
    hResult,
    trustResult(state, 'M', mReasons, mRecover, 'Three cycles of healthy populations and habitat'),
    trustResult(state, 'C', cReasons, cRecover, 'Three cycles of healthy water and producers'),
  ];
}

function settleLargeFish(state, localFish) {
  const eligible = state.zones.filter((zone) => zone.largeBreedEligible);
  const breed = reached(state.counters, 'largeFishBreedStreak', eligible.length > 0, 5);
  const starving = state.zones.filter((zone) => zone.largeStarvationEligible && zone.fish.largeSizeFish > 0);
  const available = sum(starving.map((zone) => zone.fish.largeSizeFish));
  const mortality = Math.min(1, available);
  if (mortality > 0) {
    for (const zone of starving) {
      const loss = mortality * (zone.fish.largeSizeFish / available);
      zone.fish.largeSizeFish -= loss;
      zone.losses.largeSizeFish ??= blankLosses();
      zone.losses.largeSizeFish.starvationDeaths += loss;
      zone.biologicalLoss += loss;
      zone.organicMatter = clamp((zone.unclampedOrganicMatter ?? zone.organicMatter) + 0.10 * loss);
    }
  }
  if (breed) {
    const abundance = sum(eligible.map((zone) => localFish[zone.index].largeSizeFish));
    for (const zone of eligible) zone.fish.largeSizeFish += 2 * localFish[zone.index].largeSizeFish / abundance;
  }
}

function reconcileFish(state) {
  for (const species of FISH_SPECIES) {
    const combined = sum(state.zones.map((zone) => zone.fish[species]));
    state.fish[species] = clamp(combined);
    if (combined > 100) {
      for (const zone of state.zones) zone.fish[species] *= 100 / combined;
    }
  }
}

function nextFishShares(state) {
  return fishRecord((species) => {
    const weights = state.zones.map((zone) => Math.max(0.01, zone.oxygen / 100)
      * Math.max(0.01, zone.foodRatios[species] ?? 1)
      * (zone.temperature >= 14 && zone.temperature <= 24 ? 1 : 0.5));
    const totalWeight = sum(weights);
    const mixed = weights.map((weight, index) => 0.70 * state.fishShares[species][index] + 0.30 * weight / totalWeight);
    const mixedTotal = sum(mixed);
    return mixed.map((share) => share / mixedTotal);
  });
}

function collectLosses(zones) {
  const global = blankLosses();
  const bySpecies = {};
  for (const zone of zones) {
    for (const [species, losses] of Object.entries(zone.losses)) {
      bySpecies[species] ??= blankLosses();
      for (const field of LOSS_FIELDS) {
        const amount = losses[field] ?? 0;
        global[field] += amount;
        bySpecies[species][field] += amount;
      }
    }
  }
  return { global, bySpecies };
}

export function isRestricted(state, zoneIndex) {
  return (state.activeRestriction ?? []).some(r => (r.global || r.zoneIndex === zoneIndex) && r.expiresTurn >= state.turn);
}

function openNextTurn(state, random) {
  state.turn++;
  state.ap = ACTION_POINTS;
  state.activeRestriction = (state.activeRestriction ?? []).filter(r => r.expiresTurn >= state.turn);
  let result = null;
  if (state.suggestion?.status === 'queued' && state.suggestion.resolvesTurn === state.turn) {
    const accepted = typeof state.suggestion.outcome === 'boolean'
      ? state.suggestion.outcome
      : Math.floor(clamp(random(), 0, 1 - Number.EPSILON) * 100) + 1 <= state.suggestion.probability;
    state.suggestion.status = accepted ? 'accepted' : 'declined';
    const duration = accepted ? (state.suggestion.duration ?? (random() < 0.5 ? 1 : 2)) : 0;
    state.suggestion.duration = duration;
    const location = zoneCode(state.suggestion.zoneIndex);
    state.suggestion.message = accepted
      ? `Global advisory accepted. Fishing paused for ${duration} cycles.`
      : `Global advisory declined. Fishing continues.`;
    if (accepted) {
      const foodWaiverDuration = duration;
      state.suggestion.foodWaiverDuration = foodWaiverDuration;
      state.foodWaivedUntil = Math.max(state.foodWaivedUntil ?? 0, state.turn + foodWaiverDuration - 1);
      state.counters.hAcuteFoodStreak = state.counters.hFoodLowStreak = state.counters.hFoodSurplusStreak = 0;
      state.activeRestriction = [{global:true,turn:state.turn,expiresTurn:state.turn+duration-1}];
    }
    result = { ...state.suggestion };
  }
  state.reroutes = (state.reroutes??[]).filter(r=>r.expiresTurn>=state.turn);
  for(const zone of state.zones) zone.fleet=baselineFleet(zone.index);
  for(const route of state.reroutes) {
    const from=state.zones[route.from], to=state.zones[route.to];
    if(route.turn <= state.turn && from.fleet[route.ship]>0) from.fleet[route.ship]--;
  }
  for (const zone of state.zones) {
    zone.fish = fishRecord((species) => state.fish[species] * state.fishShares[species][zone.index]);
    zone.sunlight = sunlightAt(state.turn);
    measureEquipment(zone);
    measureShipping(zone, state.activeRestriction);
  }
  state.fleet=Object.fromEntries(['cargo','small','trawler'].map(k=>[k,state.zones.reduce((n,z)=>n+z.fleet[k],0)]));
  state.arrivals = [];
  for (const migration of state.migrations??[]) {
    if (migration.turn !== state.turn) continue;
    const zone=state.zones[migration.zoneIndex];
    const amount=zone.oxygen>=55 && zone.zooplankton>=20 ? Math.min(migration.amount,100-state.fish.forageFish) : 0;
    zone.fish.forageFish += amount;
    state.fish.forageFish += amount;
    state.arrivals.push({...migration,amount});
  }
  if (state.arrivals.length && state.fish.forageFish>0)
    state.fishShares.forageFish=state.zones.map(z=>z.fish.forageFish/state.fish.forageFish);
  state.migrations=(state.migrations??[]).filter(m=>m.turn>state.turn);
  return result;
}

export function endTurn(state, { random = Math.random } = {}) {
  if (state.gameOver) return null;
  const { turn, zones } = state;
  const localFish = zones.map((zone) => ({ ...zone.fish }));
  const initialLarge = state.fish.largeSizeFish;
  const largeNaturalLoss = turn % 5 === 0 ? Math.min(1, initialLarge) : 0;
  const environment = { baseTemperature: temperatureAt(turn), sunlight: sunlightAt(turn) };
  const beforeMaintenance = zones.map(z => Object.fromEntries(ATTACHED.map(k=>[k,z[k]])));
  const maintenance = finishMaintenance(state);
  for (const zone of zones) {
    const before=beforeMaintenance[zone.index];
    const impact=sum(ATTACHED.map(k => (before[k]-zone[k])/Math.max(before[k],10)))/ATTACHED.length;
    zone.cleaningImpact=impact;
    zone.cleaningStress=clamp((zone.cleaningStress??0)*0.65+impact,0,1);
    zone.communityIntegrity=sum(ATTACHED.map((k,i)=>Math.min(1,zone[k]/[25,15,15,20][i])))/ATTACHED.length;
  }
  const thermalEvents = [];
  for (const zone of zones) {
    if (zone.thermalPending && zone.computePower > 0) {
      const before = zone.computePower;
      zone.computePower = clamp(before - THERMAL_DERATE);
      thermalEvents.push({ zoneIndex: zone.index, amount: before - zone.computePower,
        message: `${zone.id} automatic cooling lowered compute to ${zone.computePower}.` });
    }
    measureEquipment(zone);
    measureShipping(zone, state.activeRestriction);
    settleEnvironment(zone, environment);
    zone.thermalPending = zone.computePower > 0 && zone.temperature >= THERMAL_TRIGGER
      && (zone.foulingLoad > 25 || zone.jellyAdults >= 25);
    const largeNaturalDeath = initialLarge > 0 ? largeNaturalLoss * zone.fish.largeSizeFish / initialLarge : 0;
    settleEcology(zone, { turn, largeNaturalDeath });
  }

  settleLargeFish(state, localFish);
  reconcileFish(state);
  const metrics = getMetrics(state, localFish);
  const trustChanges = evaluateTrust(state, metrics);
  state.defeated = trustChanges.filter(({ after }) => after === 0).map(({ faction }) => faction);
  state.gameOver = state.defeated.length > 0;
  const report = {
    turn, metrics, fish: { ...state.fish }, trust: { ...state.trust }, trustChanges,
    actions: state.pendingActions.slice(), maintenance, thermalEvents,
    thermalWarnings: zones.filter((zone) => zone.thermalPending).map((zone) => zone.index),
    losses: collectLosses(zones), zones: structuredClone(zones), suggestion: null,
    gameOver: state.gameOver, defeated: state.defeated.slice(),
  };
  state.pendingActions = [];
  state.pendingMaintenance = [];
  if (!state.gameOver) {
    state.fishShares = nextFishShares(state);
    report.suggestion = openNextTurn(state, random);
  }
  state.lastReport = report;
  return report;
}
