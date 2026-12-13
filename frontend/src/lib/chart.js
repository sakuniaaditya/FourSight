/**
 * Chart palette — validated with the dataviz validator against the dark chart
 * surface (#0a0c1b): lightness band, chroma, contrast pass; slots 1↔2 sit in the
 * CVD 6–8 floor band, so two-series charts always carry a legend + direct labels.
 * Assign in fixed order; never cycle.
 */
export const SERIES = ['#9673ff', '#0ea5e9', '#d9659a', '#c28e12', '#2fa57d'];

/** Reserved status colors (always shown with a text label). */
export const STATUS_COLORS = { done: '#34d399', in_progress: '#38bdf8', todo: '#64748b', blocked: '#f87171' };

export const axis = { tick: { fill: '#94a3b8', fontSize: 11 }, axisLine: false, tickLine: false };
export const grid = { stroke: 'rgba(255,255,255,0.05)', vertical: false };
export const tooltipCursor = { fill: 'rgba(255,255,255,0.03)' };
