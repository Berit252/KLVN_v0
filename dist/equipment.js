// Shared by simulation and maintenance previews. Fouling is not a percentage.
export function equipmentEfficiency(fouling) {
  const lightLoss = 0.005 * Math.min(15, Math.max(0, fouling - 10));
  const heavyLoss = 0.01 * Math.max(0, fouling - 25);
  return Math.max(0.60, 1 - lightLoss - heavyLoss);
}
