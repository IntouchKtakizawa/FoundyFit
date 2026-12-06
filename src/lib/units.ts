export type Units = 'metric' | 'imperial';

const KG_PER_LB = 0.45359237;
const KM_PER_MI = 1.609344;

// Values are stored in metric (kg, km) and converted for display only.
export const weightUnit = (u: Units) => (u === 'imperial' ? 'lb' : 'kg');
export const distanceUnit = (u: Units) => (u === 'imperial' ? 'mi' : 'km');

export function displayWeight(kg: number | undefined, u: Units): number | undefined {
  if (kg === undefined || kg === null || Number.isNaN(kg)) return undefined;
  return round1(u === 'imperial' ? kg / KG_PER_LB : kg);
}
export function storeWeight(v: number | undefined, u: Units): number | undefined {
  if (v === undefined || v === null || Number.isNaN(v)) return undefined;
  return u === 'imperial' ? v * KG_PER_LB : v;
}
export function displayDistance(km: number | undefined, u: Units): number | undefined {
  if (km === undefined || km === null || Number.isNaN(km)) return undefined;
  return round2(u === 'imperial' ? km / KM_PER_MI : km);
}
export function storeDistance(v: number | undefined, u: Units): number | undefined {
  if (v === undefined || v === null || Number.isNaN(v)) return undefined;
  return u === 'imperial' ? v * KM_PER_MI : v;
}
export const round1 = (n: number) => Math.round(n * 10) / 10;
export const round2 = (n: number) => Math.round(n * 100) / 100;
