import {
  ForecastConfidence,
  ForecastTrend,
  ModelEvaluation,
  ProductForecast,
  RecommendationPriority,
  StockRiskType,
} from '@features/seller/models/seller-forecast.models';
import {
  formatCount,
} from '@features/seller/utils/seller-analytics-format';

/**
 * Textos de la proyección. Siempre presentan los
 * resultados como estimaciones, nunca como ventas
 * ni certezas.
 */

const decimalFormat =
  new Intl.NumberFormat('es-PE', {
    maximumFractionDigits: 1,
  });

export function formatDecimal(
  value: number | null | undefined,
): string {
  return typeof value === 'number' &&
    Number.isFinite(value)
    ? decimalFormat.format(value)
    : '—';
}

export const TREND_LABELS: Record<ForecastTrend, string> = {
  CRECIENTE: 'Creciente',
  ESTABLE: 'Estable',
  DECRECIENTE: 'Decreciente',
  DATOS_INSUFICIENTES: 'Datos insuficientes',
};

export const TREND_ICONS: Record<ForecastTrend, string> = {
  CRECIENTE: 'trending-up-outline',
  ESTABLE: 'remove-outline',
  DECRECIENTE: 'trending-down-outline',
  DATOS_INSUFICIENTES: 'help-circle-outline',
};

export const CONFIDENCE_LABELS: Record<ForecastConfidence, string> = {
  BAJA: 'Confianza baja',
  MEDIA: 'Confianza media',
  ALTA: 'Confianza alta',
};

export const CONFIDENCE_HELP =
  'Nivel cualitativo calculado con los días de historial, la continuidad de la actividad y el error al pronosticar semanas pasadas. No es una probabilidad.';

export const STOCK_RISK_LABELS: Record<StockRiskType, string> = {
  SIN_STOCK_CON_INTERES: 'Sin stock con interés',
  INTERES_ALTO_STOCK_BAJO: 'Interés alto y stock bajo',
  CRECIENTE_STOCK_BAJO: 'Interés creciente y stock bajo',
  STOCK_ALTO_INTERES_DECRECIENTE: 'Stock alto e interés decreciente',
  DATOS_INSUFICIENTES: 'Sin datos suficientes',
  SIN_RIESGO_DETECTADO: 'Sin riesgo detectado',
};

export const PRIORITY_LABELS: Record<RecommendationPriority, string> = {
  ALTA: 'Prioridad alta',
  MEDIA: 'Prioridad media',
  BAJA: 'Prioridad baja',
};

const dateTimeFormat =
  new Intl.DateTimeFormat('es-PE', {
    timeZone: 'America/Lima',
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });

/** Fecha y hora de generación en hora de Lima. */
export function formatGeneratedAt(
  iso: string,
): string {
  const date = new Date(iso);

  return Number.isNaN(date.getTime())
    ? '—'
    : dateTimeFormat.format(date);
}

/**
 * "+3,9 % frente a los últimos 7 días" o
 * "Sin base comparable" (nunca Infinity).
 */
export function describeExpectedChange(
  forecast: ProductForecast['pronostico'],
): string {
  if (!forecast) {
    return 'Sin pronóstico';
  }

  const variation = forecast.variacionPorcentual;

  if (
    !forecast.comparable ||
    variation === null ||
    !Number.isFinite(variation)
  ) {
    return 'Sin base comparable';
  }

  if (variation === 0) {
    return 'Igual que los últimos 7 días';
  }

  const sign = variation > 0 ? '+' : '−';

  return `${sign}${decimalFormat.format(Math.abs(variation))} % frente a los últimos 7 días`;
}

export function describeWeeklyChange(
  trend: ProductForecast['tendencia'],
): string | null {
  const value = trend.cambioSemanalPorcentual;

  if (
    trend.clasificacion === 'DATOS_INSUFICIENTES' ||
    value === null ||
    !Number.isFinite(value)
  ) {
    return null;
  }

  const sign = value > 0 ? '+' : value < 0 ? '−' : '';

  return `${sign}${decimalFormat.format(Math.abs(value))} % por semana en los últimos ${trend.diasUsados} días`;
}

/** WAPE como porcentaje legible ("24,9 %"). */
export function formatWape(
  wape: number | null,
): string {
  return wape === null || !Number.isFinite(wape)
    ? 'no calculable'
    : `${decimalFormat.format(wape * 100)} %`;
}

export interface EvaluationText {
  available: boolean;
  summary: string;
  detail: string | null;
}

export function describeEvaluation(
  evaluation: ModelEvaluation,
): EvaluationText {
  if (!evaluation.disponible || !evaluation.modelo) {
    return {
      available: false,
      summary: 'Precisión aún no medible',
      detail: evaluation.motivo,
    };
  }

  const model = evaluation.modelo;
  const base = evaluation.lineaBase;

  return {
    available: true,
    summary:
      `Error medio de ${formatDecimal(model.mae)} puntos de interés por día (WAPE ${formatWape(model.wape)})`,
    detail:
      `Medido al pronosticar los últimos ${evaluation.diasValidacion} días de ${formatCount(evaluation.productosEvaluados)} producto(s) sin usar esos días (${formatCount(model.observaciones)} observaciones).` +
      (base
        ? ` Referencia simple (media de la semana previa): ${formatDecimal(base.mae)} por día (WAPE ${formatWape(base.wape)}).`
        : '') +
      (evaluation.motivo ? ` ${evaluation.motivo}` : ''),
  };
}
