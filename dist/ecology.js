import { SHELL_MATERIALS } from './materials.js';
import { prepareFish, finishFish, FISH_SPECIES } from './fish.js';

const residentSpecies = [
  'phytoplankton', 'zooplankton', 'decomposers', 'biofilm', 'sponges',
  'seagrass', 'seaUrchins', 'mussels', 'jellyPolyps', 'jellyEphyrae', 'jellyAdults',
];
const biologicalLossKinds = ['naturalDeaths', 'environmentDeaths', 'starvationDeaths', 'lifecycleDeaths'];
// The PDF crops the final column of the visitor table after these conditions.
const VISITOR_LOW_PREY_LOSS = 2;
const BIRD_LOW_PREY_ABUNDANCE = 2.5;
const BIRD_DISTURBANCE_LOSS = 2;
const clamp = (value, min = 0, max = 100) => Math.max(min, Math.min(max, value));
const sum = (values) => values.reduce((total, value) => total + value, 0);

export function createEcology() {
  return {
    phytoplankton: 40,
    zooplankton: 45,
    decomposers: 20,
    biofilm: 25,
    sponges: 15,
    seagrass: 35,
    seaUrchins: 12,
    mussels: 15,
    jellyPolyps: 20,
    jellyEphyrae: 1,
    jellyAdults: 25,
    turtleVisits: 8,
    birdVisits: 12,
    ephyraeAges: [1, 0, 0],
    polypCycle: { cold: 0, warm: 0, cooldown: 0 },
    bioStreaks: {},
    foodRatios: {},
    losses: {},
    biologicalLoss: 0,
  };
}

function prepareResidents(zone, streak, reserve, request) {
  const lowSun = streak('lowSun', zone.sunlight <= 2);
  const lowOxygen = streak('lowOxygen', zone.oxygen < 35);
  const highTemperature = streak('highTemperature', zone.temperature >= 27);
  const lowOrganic = streak('lowOrganic', zone.organicMatter < 10);

  reserve('zooplankton', 'naturalDeaths', zone.zooplankton * 0.05);
  reserve('decomposers', 'naturalDeaths', zone.decomposers * 0.10);
  reserve('biofilm', 'naturalDeaths', 1);
  reserve('jellyEphyrae', 'naturalDeaths', zone.jellyEphyrae * 0.15);
  reserve('jellyAdults', 'naturalDeaths', zone.jellyAdults * 0.04);

  if (lowSun >= 2) {
    reserve('phytoplankton', 'environmentDeaths', 5);
    reserve('seagrass', 'environmentDeaths', 3);
  }
  if (lowOrganic >= 2) reserve('decomposers', 'environmentDeaths', 2);
  if (zone.substrate < 30) reserve('biofilm', 'environmentDeaths', 2);
  if (zone.substrate < 25) {
    reserve('sponges', 'environmentDeaths', 2);
    reserve('mussels', 'environmentDeaths', 2);
    reserve('jellyPolyps', 'environmentDeaths', 2);
  }
  if (lowOxygen >= 2) {
    for (const species of ['sponges', 'mussels', 'seaUrchins', 'jellyAdults']) {
      reserve(species, 'environmentDeaths', 2);
    }
  }
  if (highTemperature >= 2) {
    reserve('sponges', 'environmentDeaths', 3);
    reserve('seagrass', 'environmentDeaths', 3);
    reserve('seaUrchins', 'environmentDeaths', 2);
  }

  // Feeding plus food-funded recruitment from dormant eggs at low abundance.
  request('zooplankton', 'phytoplankton', 0.2 * zone.zooplankton + (zone.oxygen >= 45 ? 4 * Math.max(0, 1 - zone.zooplankton / 45) : 0));
  request('decomposers', 'organicMatter', 0.20 * zone.decomposers);
  request('biofilm', 'organicMatter', 0.06 * zone.biofilm);
  request('sponges', 'phytoplankton', 0.04 * zone.sponges);
  request('sponges', 'zooplankton', 0.03 * zone.sponges);
  request('seaUrchins', 'seagrass', 0.025 * zone.seaUrchins);
  request('mussels', 'phytoplankton', 0.035 * zone.mussels);
  request('mussels', 'organicMatter', 0.015 * zone.mussels);
  request('jellyPolyps', 'zooplankton', 0.05 * zone.jellyPolyps);
  request('jellyEphyrae', 'zooplankton', 0.07 * zone.jellyEphyrae);
  request('jellyAdults', 'zooplankton', 0.10 * zone.jellyAdults);
  request('turtleVisits', 'jellyAdults', 0.04 * zone.turtleVisits);
  request('birdVisits', 'forageFish', 0.008 * zone.birdVisits);
}

function releaseEphyrae(zone, foodRatio) {
  const cycle = zone.polypCycle;
  const suitable = zone.jellyPolyps >= 10 && zone.oxygen >= 45;
  if (cycle.cooldown > 0) {
    cycle.cooldown -= 1;
    return 0;
  }
  if (!suitable) {
    cycle.cold = 0;
    cycle.warm = 0;
    return 0;
  }
  if (zone.temperature <= 14) {
    cycle.cold = cycle.warm > 0 ? 1 : Math.min(2, cycle.cold + 1);
    cycle.warm = 0;
    return 0;
  }
  if (zone.temperature >= 15 && zone.temperature <= 20 && cycle.cold >= 2) {
    cycle.warm += 1;
    if (cycle.warm < 2 || foodRatio < 0.8) return 0;
    cycle.cold = 0;
    cycle.warm = 0;
    cycle.cooldown = 6;
    return Math.min(12, 0.30 * zone.jellyPolyps);
  }
  cycle.cold = 0;
  cycle.warm = 0;
  return 0;
}

function finishResidents(zone, streak, die, ratios, intake) {
  const growth = {};
  const inTemperateWater = zone.temperature >= 14 && zone.temperature <= 24;
  const space = zone.availableSubstrate > 0;

  if (zone.sunlight >= 4 && inTemperateWater && zone.oxygen >= 40) {
    growth.phytoplankton = 12;
  }
  growth.zooplankton = Math.min(6, 0.70 * intake('zooplankton', 'phytoplankton'));
  growth.decomposers = Math.min(4, 0.50 * intake('decomposers', 'organicMatter'));
  if (zone.biofilm > 0 && space && zone.substrate >= 50 && zone.organicMatter >= 15 &&
      zone.oxygen >= 40 && ratios.biofilm >= 0.8) {
    growth.biofilm = 2;
  }
  if (streak('spongeBreeding', zone.sponges > 0 && space && zone.substrate >= 50 &&
      zone.oxygen >= 50 && ratios.sponges >= 0.8, 3) >= 3) {
    growth.sponges = 1;
  }
  if (zone.sunlight >= 5 && inTemperateWater && zone.oxygen >= 50) {
    growth.seagrass = clamp(75 - zone.seagrass, 0, 2);
  }
  if (streak('urchinBreeding', zone.seaUrchins > 0 && inTemperateWater &&
      zone.oxygen >= 50 && ratios.seaUrchins >= 0.8, 3) >= 3) {
    growth.seaUrchins = 1;
  }
  if (streak('musselBreeding', zone.mussels > 0 && space && zone.substrate >= 40 &&
      zone.oxygen >= 45 && zone.temperature >= 12 && zone.temperature <= 25 &&
      ratios.mussels >= 0.8, 3) >= 3) {
    growth.mussels = 2;
  }
  if (zone.jellyPolyps > 0 && space && zone.substrate >= 40 && inTemperateWater &&
      ratios.jellyPolyps >= 0.8) {
    growth.jellyPolyps = 2;
  }

  // Material affects new attached growth only, after habitat/food gates.
  const attachmentRate = SHELL_MATERIALS[zone.shellMaterial]?.growthMultiplier ?? 1;
  for (const species of ['biofilm', 'sponges', 'mussels', 'jellyPolyps']) {
    if (growth[species]) growth[species] *= attachmentRate;
  }

  if (streak('zooplanktonStarvation', zone.zooplankton > 0 && ratios.zooplankton < 0.5) >= 2) {
    die('zooplankton', 'starvationDeaths', 3);
  }
  if (streak('urchinStarvation', zone.seaUrchins > 0 && ratios.seaUrchins < 0.5) >= 3) {
    die('seaUrchins', 'starvationDeaths', 1);
  }
  if (streak('polypStarvation', zone.jellyPolyps > 0 && ratios.jellyPolyps < 0.5) >= 3) {
    die('jellyPolyps', 'starvationDeaths', 1);
  }

  const mature = 0.85 * zone.ephyraeAges[2];
  growth.jellyAdults = die('jellyEphyrae', 'lifecycleTransfers', mature * 0.60);
  die('jellyEphyrae', 'lifecycleDeaths', mature * 0.40);
  zone.ephyraeAges = [releaseEphyrae(zone, ratios.jellyPolyps), 0.85 * zone.ephyraeAges[0], 0.85 * zone.ephyraeAges[1]];
  return growth;
}

function updateVisits(zone, snapshot, streak) {
  const disturbed = snapshot.shipTraffic >= 25 || snapshot.noise >= 6;
  let turtleChange = 0;
  if (snapshot.jellyAdults >= 25 && snapshot.shipTraffic < 20 && snapshot.noise <= 3) turtleChange += 2;
  if (disturbed) turtleChange -= 2;
  if (snapshot.organicMatter >= 65) turtleChange -= 2;
  if (streak('turtleLowPrey', snapshot.jellyAdults < 15) >= 2) turtleChange -= VISITOR_LOW_PREY_LOSS;

  let birdChange = 0;
  if (snapshot.fish.forageFish >= 4.5 && snapshot.shipTraffic <= 20) birdChange += 2.5;
  if (streak('birdLowPrey', snapshot.fish.forageFish < BIRD_LOW_PREY_ABUNDANCE) >= 1) birdChange -= VISITOR_LOW_PREY_LOSS;
  if (disturbed) birdChange -= BIRD_DISTURBANCE_LOSS;
  zone.turtleVisits = clamp(snapshot.turtleVisits + turtleChange);
  zone.birdVisits = clamp(snapshot.birdVisits + birdChange);
}

export function settleEcology(zone, context) {
  const snapshot = { ...zone, fish: { ...zone.fish } };
  const abundance = {
    ...Object.fromEntries(residentSpecies.map((species) => [species, snapshot[species]])),
    ...snapshot.fish,
    organicMatter: snapshot.organicMatter,
  };
  const losses = Object.fromEntries([...residentSpecies, ...FISH_SPECIES].map((species) => [species, {
    naturalDeaths: 0,
    environmentDeaths: 0,
    starvationDeaths: 0,
    predationLoss: 0,
    fishingLoss: 0,
    lifecycleDeaths: 0,
    lifecycleTransfers: 0,
  }]));
  const demands = {};
  const actual = {};
  const remaining = (species) => abundance[species];

  function die(species, kind, desired) {
    const applied = Math.min(remaining(species), desired);
    abundance[species] = Math.max(0, abundance[species] - applied);
    losses[species][kind] += applied;
    return applied;
  }

  function streak(name, condition, resetAt) {
    const count = condition ? (zone.bioStreaks[name] ?? 0) + 1 : 0;
    zone.bioStreaks[name] = count >= resetAt ? 0 : count;
    return count;
  }

  function resetStreak(name) {
    zone.bioStreaks[name] = 0;
  }

  function request(consumer, resource, desired) {
    if (desired <= 0) return;
    const requests = demands[resource] ??= [];
    requests.push({ consumer, desired });
  }

  prepareResidents(snapshot, streak, die, request);
  prepareFish(snapshot, context, streak, die, request, remaining);

  const totalDemand = {};
  const totalIntake = {};
  for (const [resource, consumers] of Object.entries(demands)) {
    const encounter = resource === 'zooplankton' ? Math.min(1, snapshot.zooplankton / 25) : 1;
    // Only natural predators get the low-density catch penalty; fishing is unchanged.
    const accessible = consumers.map(({ consumer, desired }) => desired * (
      resource === 'forageFish' && ['birdVisits', 'midSizeFish', 'largeSizeFish'].includes(consumer)
        ? Math.min(1, snapshot.fish.forageFish / 3.5) : 1));
    const accessibleTotal = sum(accessible);
    const ratio = accessibleTotal > 0 ? Math.min(encounter, remaining(resource) / accessibleTotal) : 0;
    for (const [index, { consumer, desired }] of consumers.entries()) {
      const intake = Math.min(remaining(resource), accessible[index] * ratio);
      const ledger = actual[consumer] ??= {};
      ledger[resource] = (ledger[resource] ?? 0) + intake;
      totalDemand[consumer] = (totalDemand[consumer] ?? 0) + desired;
      totalIntake[consumer] = (totalIntake[consumer] ?? 0) + intake;
      if (resource === 'organicMatter') abundance[resource] -= intake;
      else die(resource, consumer === 'fishing' ? 'fishingLoss' : 'predationLoss', intake);
    }
  }

  const ratios = Object.fromEntries(Object.keys(totalDemand).map((consumer) => [consumer,
    clamp(totalIntake[consumer] / totalDemand[consumer], 0, 1),
  ]));
  const consumption = (consumer, resource) => actual[consumer]?.[resource] ?? 0;
  const growth = finishResidents(snapshot, streak, die, ratios, consumption);
  const fishGrowth = finishFish(snapshot, context, streak, die, ratios, remaining, resetStreak);

  updateVisits(zone, snapshot, streak);
  zone.ephyraeAges = snapshot.ephyraeAges;
  zone.jellyEphyrae = sum(zone.ephyraeAges);
  for (const species of residentSpecies) {
    if (species !== 'jellyEphyrae') zone[species] = clamp(remaining(species) + (growth[species] ?? 0));
  }
  zone.fish = Object.fromEntries(FISH_SPECIES.map((species) => [species,
    Math.max(0, remaining(species) + (fishGrowth[species] ?? 0)),
  ]));
  zone.largeBreedEligible = snapshot.largeBreedEligible;
  zone.largeStarvationEligible = snapshot.largeStarvationEligible;
  zone.foodRatios = ratios;
  zone.zoneCatch = totalIntake.fishing ?? 0;
  zone.catchBySpecies = Object.fromEntries(FISH_SPECIES.map((species) => [species, consumption('fishing', species)]));
  zone.losses = losses;
  zone.biologicalLoss = sum(Object.values(losses).map((record) => sum(biologicalLossKinds.map((kind) => record[kind]))));
  zone.unclampedOrganicMatter = remaining('organicMatter') + 5 + 0.10 * zone.biologicalLoss + 0.03 * snapshot.fishingPressure;
  zone.organicMatter = clamp(zone.unclampedOrganicMatter);
}
