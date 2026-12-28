/**
 * Couleurs des graphiques. Ordre catégoriel vérifié : contraste ≥ 3:1 sur blanc et séparation
 * suffisante entre voisins pour les principales formes de daltonisme.
 */
export const SERIES_COLORS = ['#1f7a57', '#c97f1e', '#5b8fc7', '#a34e6e'] as const;

/** Rampe séquentielle, du plus faible au plus fort. */
export const RAMP = ['#d3e2d4', '#a8c3a5', '#6fa084', '#37765a', '#12392d'] as const;

export const CHART_INK = { grid: '#e3e8e4', text: '#5b6761', surface: '#ffffff' } as const;
