import {
  comparison,
} from '@features/seller/testing/analytics-fixtures';

import {
  countLabel,
  describeVariation,
  formatContactRate,
  formatCount,
  formatPeriodRange,
  formatShortDate,
} from './seller-analytics-format';

describe('seller-analytics-format', () => {
  describe('describeVariation', () => {
    it('muestra la variación con signo y un decimal', () => {
      expect(describeVariation(comparison(15, 10, 50))).toMatchObject({
        label: '+50 %',
        tone: 'up',
      });
      expect(describeVariation(comparison(2, 3, -33.3))).toMatchObject({
        label: '−33.3 %',
        tone: 'down',
      });
    });

    it('sin cambios cuando la variación es 0', () => {
      expect(describeVariation(comparison(0, 0, 0))).toMatchObject({
        label: 'Sin cambios',
        tone: 'flat',
      });
    });

    it('comparable=false: "Sin base comparable" y nunca un porcentaje', () => {
      const text = describeVariation(comparison(7, 0, null, false));

      expect(text.label).toBe('Sin base comparable');
      expect(text.tone).toBe('none');
      expect(text.detail).toBe('El periodo anterior no tuvo actividad');
    });

    it.each([
      Number.POSITIVE_INFINITY,
      Number.NaN,
    ])('trata %s como sin base comparable', (value) => {
      const text = describeVariation({
        actual: 3,
        anterior: 0,
        variacionPorcentual: value,
        comparable: true,
      });

      expect(text.label).toBe('Sin base comparable');
      expect(JSON.stringify(text)).not.toMatch(/NaN|Infinity|undefined/);
    });
  });

  it('formatContactRate: por cada 100 vistas, null sin vistas, admite más de 100', () => {
    expect(formatContactRate(null)).toBe('Sin vistas');
    expect(formatContactRate(12.5)).toBe('12.5 por cada 100 vistas');
    expect(formatContactRate(150)).toBe('150 por cada 100 vistas');
  });

  it('countLabel usa singular solo para 1', () => {
    expect(countLabel(1, 'vista', 'vistas')).toBe('1 vista');
    expect(countLabel(0, 'vista', 'vistas')).toBe('0 vistas');
    expect(countLabel(2, 'vista', 'vistas')).toBe('2 vistas');
  });

  it('formatCount nunca muestra NaN ni Infinity', () => {
    expect(formatCount(1234)).toBe('1,234');
    expect(formatCount(Number.NaN)).toBe('—');
    expect(formatCount(Number.POSITIVE_INFINITY)).toBe('—');
    expect(formatCount(undefined)).toBe('—');
  });

  it('formatea fechas de calendario sin desplazarlas por zona horaria', () => {
    expect(formatShortDate('2026-12-04')).toBe('4 dic');
    expect(formatShortDate('2026-01-01')).toBe('1 ene');
    expect(
      formatPeriodRange({ desde: '2026-11-05', hasta: '2026-12-04' }),
    ).toBe('Del 5 nov al 4 dic');
  });
});
