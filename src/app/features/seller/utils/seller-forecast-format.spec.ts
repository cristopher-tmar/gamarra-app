import {
  testProductForecast,
} from '@features/seller/testing/analytics-fixtures';

import {
  describeEvaluation,
  describeExpectedChange,
  describeWeeklyChange,
  formatGeneratedAt,
  formatWape,
} from './seller-forecast-format';

describe('seller-forecast-format', () => {
  const forecast = testProductForecast(1).pronostico;

  it('describe el cambio esperado frente a lo observado', () => {
    expect(describeExpectedChange(forecast)).toBe(
      '+15 % frente a los últimos 7 días',
    );
    expect(
      describeExpectedChange(
        forecast && { ...forecast, variacionPorcentual: -24.7 },
      ),
    ).toBe('−24.7 % frente a los últimos 7 días');
  });

  it('sin base comparable o valores no finitos nunca muestra un porcentaje', () => {
    expect(
      describeExpectedChange(
        forecast && { ...forecast, variacionPorcentual: null, comparable: false },
      ),
    ).toBe('Sin base comparable');
    expect(
      describeExpectedChange(
        forecast && { ...forecast, variacionPorcentual: Number.POSITIVE_INFINITY },
      ),
    ).toBe('Sin base comparable');
    expect(describeExpectedChange(null)).toBe('Sin pronóstico');
  });

  it('cambio semanal solo cuando hay tendencia calculada', () => {
    expect(describeWeeklyChange(testProductForecast(1).tendencia)).toBe(
      '+18.5 % por semana en los últimos 28 días',
    );
    expect(
      describeWeeklyChange({
        clasificacion: 'DATOS_INSUFICIENTES',
        cambioSemanal: null,
        cambioSemanalPorcentual: null,
        diasUsados: 0,
      }),
    ).toBeNull();
  });

  it('WAPE en porcentaje o "no calculable"', () => {
    expect(formatWape(0.249)).toBe('24.9 %');
    expect(formatWape(null)).toBe('no calculable');
  });

  it('evaluación disponible: error del modelo y referencia simple', () => {
    const text = describeEvaluation({
      disponible: true,
      motivo: null,
      productosEvaluados: 3,
      diasValidacion: 7,
      modelo: { mae: 1.92, wape: 0.249, observaciones: 21 },
      lineaBase: { mae: 1.91, wape: 0.248, observaciones: 21 },
    });

    expect(text.available).toBe(true);
    expect(text.summary).toContain('1.9');
    expect(text.summary).toContain('24.9 %');
    expect(text.detail).toContain('21 observaciones');
    expect(text.detail).toContain('Referencia simple');
  });

  it('evaluación no disponible: no inventa precisión', () => {
    const text = describeEvaluation({
      disponible: false,
      motivo: 'Ningún producto tiene 28 días de historial.',
      productosEvaluados: 0,
      diasValidacion: 7,
      modelo: null,
      lineaBase: null,
    });

    expect(text).toEqual({
      available: false,
      summary: 'Precisión aún no medible',
      detail: 'Ningún producto tiene 28 días de historial.',
    });
  });

  it('fecha de generación en hora de Lima', () => {
    // 15:00 UTC = 10:00 en Lima.
    expect(formatGeneratedAt('2026-12-04T15:00:00.000Z')).toMatch(/10:00/);
    expect(formatGeneratedAt('no-es-fecha')).toBe('—');
  });
});
