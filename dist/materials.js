export const SELECTABLE_SHELLS = ['standard', 'ceramic'];
// Keep legacy material data for existing state snapshots.
export const SHELL_MATERIALS = {
  standard: { name: 'Standard alloy', substrate: 50, removal: [20, 6, 8, 4], growthMultiplier: 1.20 },
  ceramic: { name: 'Glazed ceramic', substrate: 50, removal: [24, 6, 10, 4], growthMultiplier: 0.65 },
  textured: { name: 'Textured composite', substrate: 50, removal: [20, 9, 8, 6], growthMultiplier: 1 },
};
