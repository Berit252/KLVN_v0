export const FISH_SPECIES = ['forageFish', 'reefFish', 'midSizeFish', 'largeSizeFish'];

const CATCH_DENOMINATORS = {
  forageFish: 312.5,
  reefFish: 625,
  midSizeFish: 437.5,
  largeSizeFish: 437.5,
};

const REEF_LOW_OXYGEN = 35;
const REEF_LOW_OXYGEN_LOSS = 0.10;
const MID_STARVATION_LOSS = 0.10;
const LOW_FOOD_RATIO = 0.5;

export function potentialCatch(species, pressure, abundance) {
  const demand = pressure * abundance / CATCH_DENOMINATORS[species];
  return species === 'forageFish' ? Math.min(5, demand) : demand;
}

export function prepareFish(zone, { largeNaturalDeath = 0 }, streak, reserve, request, remaining) {
  const { fish, oxygen, fishingPressure } = zone;
  reserve('forageFish', 'naturalDeaths', fish.forageFish * 0.03);
  reserve('reefFish', 'naturalDeaths', fish.reefFish * 0.03);
  reserve('midSizeFish', 'naturalDeaths', fish.midSizeFish * 0.02);
  reserve('largeSizeFish', 'naturalDeaths', largeNaturalDeath);

  if (streak('reefLowOxygen', oxygen < REEF_LOW_OXYGEN) >= 2) {
    reserve('reefFish', 'environmentDeaths', remaining('reefFish') * REEF_LOW_OXYGEN_LOSS);
  }

  request('forageFish', 'zooplankton', fish.forageFish * 0.10);
  request('reefFish', 'zooplankton', fish.reefFish * 0.04);
  request('reefFish', 'biofilm', fish.reefFish * 0.04);
  request('midSizeFish', 'forageFish', fish.midSizeFish * 0.06);
  request('midSizeFish', 'reefFish', fish.midSizeFish * 0.05);
  request('largeSizeFish', 'midSizeFish', fish.largeSizeFish * 0.05);
  request('largeSizeFish', 'forageFish', fish.largeSizeFish * 0.05);

  for (const species of FISH_SPECIES) {
    request('fishing', species, potentialCatch(species, fishingPressure, fish[species]));
  }
}

export function finishFish(zone, _context, streak, die, ratios, remaining, reset) {
  const { fish, oxygen, zooplankton, seagrass, substrate } = zone;
  const goodOxygen = oxygen >= 55;
  // Gradual recovery: no hard food-ratio cutoff at 80%.
  const forageEfficiency = Math.max(0, Math.min(1, (zooplankton - 10) / 15))
    * Math.max(0, Math.min(1, ratios.forageFish ?? 0));
  const forageBreeds = fish.forageFish > 0 && goodOxygen && forageEfficiency > 0;
  const reefBreeds = fish.reefFish > 0 && goodOxygen && (seagrass >= 35 || substrate >= 50) && ratios.reefFish >= 0.8;
  const midBreeds = fish.midSizeFish > 0 && goodOxygen && fish.forageFish >= 1.0 && ratios.midSizeFish >= 0.8;

  if (streak('midStarvation', fish.midSizeFish > 0 && ratios.midSizeFish < LOW_FOOD_RATIO) >= 2) {
    die('midSizeFish', 'starvationDeaths', remaining('midSizeFish') * MID_STARVATION_LOSS);
  }

  zone.largeBreedEligible = fish.largeSizeFish > 0 && goodOxygen && fish.midSizeFish >= 0.7 && ratios.largeSizeFish >= 0.8;
  zone.largeStarvationEligible = streak(
    'largeStarvation',
    fish.largeSizeFish > 0 && ratios.largeSizeFish < LOW_FOOD_RATIO,
  ) >= 3 && remaining('largeSizeFish') > 0;

  const growth = {};
  for (const [species, ready, neededTurns, rate] of [
    ['forageFish', forageBreeds, 2, 0.22 * forageEfficiency],
    ['reefFish', reefBreeds, 2, 0.08],
    ['midSizeFish', midBreeds, 2, 0.12],
  ]) {
    const counter = `${species}Breed`;
    growth[species] = 0;
    if (streak(counter, ready) >= neededTurns) {
      growth[species] = fish[species] * rate;
      reset(counter);
    }
  }
  return growth;
}
