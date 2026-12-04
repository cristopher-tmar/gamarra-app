import {
  TestBed,
} from '@angular/core/testing';

import {
  testPoint,
} from '@features/seller/testing/analytics-fixtures';

import {
  niceMax,
  SellerTrendChartComponent,
} from './seller-trend-chart.component';

describe('SellerTrendChartComponent', () => {
  async function render(
    points: ReturnType<typeof testPoint>[],
  ) {
    const fixture = TestBed.createComponent(
      SellerTrendChartComponent,
    );

    fixture.componentRef.setInput('points', points);
    fixture.componentRef.setInput('grouping', 'dia');
    await fixture.whenStable();

    return fixture;
  }

  it('niceMax redondea hacia arriba y nunca baja de 4', () => {
    expect(niceMax(0)).toBe(4);
    expect(niceMax(3)).toBe(4);
    expect(niceMax(7)).toBe(10);
    expect(niceMax(12)).toBe(20);
    expect(niceMax(230)).toBe(250);
    expect(niceMax(Number.NaN)).toBe(4);
  });

  it('una serie sin eventos se dibuja en 0 y lo avisa', async () => {
    const fixture = await render([
      testPoint('2026-12-01'),
      testPoint('2026-12-02'),
      testPoint('2026-12-03'),
    ]);
    const element: HTMLElement = fixture.nativeElement;

    expect(element.textContent).toContain('No hubo interacciones en este periodo');

    const baseline = fixture.componentInstance.y(0);
    const path = element.querySelector('path.trend-chart__line');

    expect(path?.getAttribute('d')).not.toMatch(/NaN|Infinity/);
    expect(
      path?.getAttribute('d')?.match(/,(\d+\.\d)/g)?.every(
        (coordinate) => coordinate === `,${baseline.toFixed(1)}`,
      ),
    ).toBe(true);
  });

  it('muestra los valores en tabla, con un día por fila y sin huecos', async () => {
    const fixture = await render([
      testPoint('2026-12-01', 2),
      testPoint('2026-12-02', 0),
      testPoint('2026-12-03', 5),
    ]);
    const element: HTMLElement = fixture.nativeElement;

    (
      element.querySelector('.trend-chart__table-toggle') as HTMLButtonElement
    ).click();
    await fixture.whenStable();

    const rows = element.querySelectorAll('tbody tr');

    expect(rows.length).toBe(3);
    expect(rows[1].textContent).toContain('2 dic');
    expect(rows[1].querySelectorAll('td')[4].textContent?.trim()).toBe('0');
  });

  it('las series se activan y desactivan, pero siempre queda una visible', async () => {
    const fixture = await render([testPoint('2026-12-01', 1)]);
    const chart = fixture.componentInstance;

    chart.toggleSeries('vistas');
    expect(chart.visibleSeries().map((serie) => serie.key)).toEqual(['interacciones']);

    chart.toggleSeries('interacciones');
    expect(chart.visibleSeries().map((serie) => serie.key)).toEqual(['interacciones']);

    chart.toggleSeries('contactos');
    expect(chart.visibleSeries().map((serie) => serie.key)).toEqual([
      'interacciones',
      'contactos',
    ]);
  });
});
