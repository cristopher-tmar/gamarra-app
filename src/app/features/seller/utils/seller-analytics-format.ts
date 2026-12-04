import {
  AnalyticsPeriod,
  MetricComparison,
} from '@features/seller/models/seller-analytics.models';

/**
 * Textos de la analítica del vendedor.
 *
 * Nunca devuelven `NaN`, `Infinity` ni
 * `undefined`: cualquier valor no finito se
 * trata como "sin dato".
 */

const numberFormat =
  new Intl.NumberFormat('es-PE');

const decimalFormat =
  new Intl.NumberFormat('es-PE', {
    maximumFractionDigits: 1,
  });

export function formatCount(
  value: number | null | undefined,
): string {
  return typeof value === 'number' &&
    Number.isFinite(value)
    ? numberFormat.format(value)
    : '—';
}

/** "1 vista", "3 vistas". */
export function countLabel(
  value: number,
  singular: string,
  plural: string,
): string {
  return `${formatCount(value)} ${value === 1 ? singular : plural}`;
}

export type VariationTone =
  | 'up'
  | 'down'
  | 'flat'
  | 'none';

export interface VariationText {
  /** Texto corto para la tarjeta. */
  label: string;
  /** Comparación completa con el periodo anterior. */
  detail: string;
  tone: VariationTone;
}

/**
 * - comparable=false (o variación no finita):
 *   "Sin base comparable".
 * - variación 0: "Sin cambios".
 * - otro caso: "+12,5 %" / "−20 %".
 */
export function describeVariation(
  comparison: MetricComparison,
): VariationText {
  const detail =
    `${formatCount(comparison.actual)} frente a ${formatCount(comparison.anterior)} en el periodo anterior`;

  const variation =
    comparison.variacionPorcentual;

  if (
    !comparison.comparable ||
    variation === null ||
    !Number.isFinite(variation)
  ) {
    return {
      label: 'Sin base comparable',
      detail:
        comparison.anterior === 0
          ? 'El periodo anterior no tuvo actividad'
          : detail,
      tone: 'none',
    };
  }

  if (variation === 0) {
    return {
      label: 'Sin cambios',
      detail,
      tone: 'flat',
    };
  }

  const sign =
    variation > 0 ? '+' : '−';

  return {
    label:
      `${sign}${decimalFormat.format(Math.abs(variation))} %`,
    detail,
    tone: variation > 0 ? 'up' : 'down',
  };
}

/**
 * Tasa de contacto: contactos por cada 100
 * vistas. `null` cuando no hubo vistas.
 */
export function formatContactRate(
  rate: number | null,
): string {
  if (
    rate === null ||
    !Number.isFinite(rate)
  ) {
    return 'Sin vistas';
  }

  return `${decimalFormat.format(rate)} por cada 100 vistas`;
}

const monthNames = [
  'ene',
  'feb',
  'mar',
  'abr',
  'may',
  'jun',
  'jul',
  'ago',
  'set',
  'oct',
  'nov',
  'dic',
];

/** "2026-12-04" → "4 dic". Sin conversión de zona horaria. */
export function formatShortDate(
  isoDate: string,
): string {
  const [, month, day] =
    isoDate.split('-').map(Number);

  if (!month || !day) {
    return isoDate;
  }

  return `${day} ${monthNames[month - 1]}`;
}

/** "Del 5 nov al 4 dic". */
export function formatPeriodRange(
  period: Pick<AnalyticsPeriod, 'desde' | 'hasta'>,
): string {
  return period.desde === period.hasta
    ? `Hoy, ${formatShortDate(period.hasta)}`
    : `Del ${formatShortDate(period.desde)} al ${formatShortDate(period.hasta)}`;
}
