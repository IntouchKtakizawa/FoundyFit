// Shared Recharts styling so every chart reads as one system in both themes.
export const CHART = {
  grid: 'rgb(var(--border))',
  axis: 'rgb(var(--subtle))',
  brand: 'rgb(var(--brand))',
  go: 'rgb(var(--go))',
  iris: 'rgb(var(--iris))',
  tick: { fill: 'rgb(var(--subtle))', fontSize: 11 },
  tooltip: {
    contentStyle: { background: 'rgb(var(--elevated))', border: '1px solid rgb(var(--border))', borderRadius: 12, fontSize: 12, color: 'rgb(var(--fg))', boxShadow: '0 10px 30px -12px rgb(0 0 0 / .3)' },
    labelStyle: { color: 'rgb(var(--muted))', fontWeight: 600 },
    itemStyle: { color: 'rgb(var(--fg))' },
    cursor: { fill: 'rgb(var(--sunken))' },
  },
};
