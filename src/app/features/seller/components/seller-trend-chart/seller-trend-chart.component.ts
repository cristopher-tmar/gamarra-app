import {
  afterNextRender,
  Component,
  computed,
  DestroyRef,
  ElementRef,
  inject,
  input,
  signal,
} from '@angular/core';

import {
  AnalyticsGrouping,
  AnalyticsSeriesPoint,
  EventMetricName,
} from '@features/seller/models/seller-analytics.models';
import {
  formatCount,
  formatShortDate,
} from '@features/seller/utils/seller-analytics-format';

export interface TrendSeriesDefinition {
  key: EventMetricName;
  label: string;
  /** Variable CSS con el color de la serie. */
  color: string;
}

/**
 * Orden fijo de las series: el color sigue a la
 * métrica, no a su posición ni a su valor.
 */
export const TREND_SERIES: TrendSeriesDefinition[] = [
  {
    key: 'interacciones',
    label: 'Interacciones',
    color: 'var(--trend-series-1)',
  },
  {
    key: 'vistas',
    label: 'Vistas',
    color: 'var(--trend-series-2)',
  },
  {
    key: 'favoritos',
    label: 'Favoritos',
    color: 'var(--trend-series-3)',
  },
  {
    key: 'contactos',
    label: 'Contactos',
    color: 'var(--trend-series-4)',
  },
  {
    key: 'seleccionesBusqueda',
    label: 'Selecciones desde búsquedas',
    color: 'var(--trend-series-5)',
  },
];

const HEIGHT = 240;
const PADDING = {
  top: 16,
  right: 16,
  bottom: 30,
  left: 40,
};

/** Máximo "redondo" del eje Y (mínimo 4). */
export function niceMax(
  value: number,
): number {
  if (!Number.isFinite(value) || value <= 4) {
    return 4;
  }

  const magnitude =
    10 ** Math.floor(Math.log10(value));

  for (const step of [1, 2, 2.5, 5, 10]) {
    const candidate = step * magnitude;

    if (candidate >= value) {
      return candidate;
    }
  }

  return 10 * magnitude;
}

/**
 * Serie temporal histórica. Dibuja en SVG sin
 * dependencias; cada periodo sin eventos llega
 * del API con 0 y se dibuja en 0.
 */
@Component({
  selector: 'app-seller-trend-chart',
  templateUrl:
    './seller-trend-chart.component.html',
  styleUrls: [
    './seller-trend-chart.component.scss',
  ],
})
export class SellerTrendChartComponent {
  readonly points =
    input.required<AnalyticsSeriesPoint[]>();

  readonly grouping =
    input<AnalyticsGrouping>('dia');

  readonly series = TREND_SERIES;

  readonly visible =
    signal<ReadonlySet<EventMetricName>>(
      new Set<EventMetricName>([
        'interacciones',
        'vistas',
      ]),
    );

  readonly showTable =
    signal(false);

  readonly hoverIndex =
    signal<number | null>(null);

  readonly width =
    signal(640);

  readonly height = HEIGHT;

  readonly padding = PADDING;

  readonly formatCount = formatCount;

  readonly visibleSeries = computed(() =>
    this.series.filter((serie) =>
      this.visible().has(serie.key),
    ),
  );

  readonly isAllZero = computed(() =>
    this.points().every(
      (point) => point.interacciones === 0,
    ),
  );

  readonly yMax = computed(() => {
    let max = 0;

    for (const point of this.points()) {
      for (const serie of this.visibleSeries()) {
        max = Math.max(max, point[serie.key]);
      }
    }

    return niceMax(max);
  });

  readonly yTicks = computed(() => {
    const max = this.yMax();

    return [0, 0.25, 0.5, 0.75, 1].map(
      (fraction) => ({
        value: max * fraction,
        y: this.y(max * fraction),
      }),
    );
  });

  readonly xTicks = computed(() => {
    const points = this.points();
    const maxLabels =
      this.width() < 480 ? 4 : 7;
    const step = Math.max(
      1,
      Math.ceil(points.length / maxLabels),
    );

    return points
      .map((point, index) => ({
        index,
        x: this.x(index),
        label: formatShortDate(point.desde),
      }))
      .filter(
        (tick) => tick.index % step === 0,
      );
  });

  readonly paths = computed(() =>
    this.visibleSeries().map((serie) => ({
      serie,
      d: this.points()
        .map(
          (point, index) =>
            `${index === 0 ? 'M' : 'L'}${this.x(index).toFixed(1)},${this.y(point[serie.key]).toFixed(1)}`,
        )
        .join(' '),
    })),
  );

  readonly hovered = computed(() => {
    const index = this.hoverIndex();

    if (index === null) {
      return null;
    }

    const point = this.points()[index];

    if (!point) {
      return null;
    }

    const x = this.x(index);

    return {
      point,
      x,
      label: this.pointLabel(point),
      alignRight:
        x > this.width() / 2,
      markers: this.visibleSeries().map(
        (serie) => ({
          serie,
          y: this.y(point[serie.key]),
          value: point[serie.key],
        }),
      ),
    };
  });

  private readonly host =
    inject<ElementRef<HTMLElement>>(ElementRef);

  constructor() {
    const destroyRef = inject(DestroyRef);

    afterNextRender(() => {
      if (typeof ResizeObserver === 'undefined') {
        return;
      }

      const observer = new ResizeObserver(
        (entries) => {
          const entryWidth =
            entries[0]?.contentRect.width ?? 0;

          if (entryWidth > 0) {
            this.width.set(
              Math.round(entryWidth),
            );
          }
        },
      );

      const plot =
        this.host.nativeElement.querySelector(
          '.trend-chart__plot',
        );

      if (plot) {
        observer.observe(plot);
      }

      destroyRef.onDestroy(() =>
        observer.disconnect(),
      );
    });
  }

  x(index: number): number {
    const count = this.points().length;
    const plotWidth =
      this.width() -
      PADDING.left -
      PADDING.right;

    if (count <= 1) {
      return PADDING.left + plotWidth / 2;
    }

    return (
      PADDING.left +
      (plotWidth * index) / (count - 1)
    );
  }

  y(value: number): number {
    const plotHeight =
      HEIGHT - PADDING.top - PADDING.bottom;

    return (
      PADDING.top +
      plotHeight -
      (plotHeight * value) / this.yMax()
    );
  }

  pointLabel(
    point: AnalyticsSeriesPoint,
  ): string {
    if (
      this.grouping() === 'semana' &&
      point.desde !== point.hasta
    ) {
      return `Semana del ${formatShortDate(point.desde)} al ${formatShortDate(point.hasta)}`;
    }

    return formatShortDate(point.desde);
  }

  isVisible(
    key: EventMetricName,
  ): boolean {
    return this.visible().has(key);
  }

  /** Siempre queda al menos una serie visible. */
  toggleSeries(
    key: EventMetricName,
  ): void {
    const next = new Set(this.visible());

    if (next.has(key)) {
      if (next.size === 1) {
        return;
      }

      next.delete(key);
    } else {
      next.add(key);
    }

    this.visible.set(next);
  }

  toggleTable(): void {
    this.showTable.update(
      (value) => !value,
    );
  }

  onPointerMove(
    event: PointerEvent,
  ): void {
    const target =
      event.currentTarget as SVGElement | null;
    const count = this.points().length;

    if (!target || count === 0) {
      return;
    }

    const rect =
      target.getBoundingClientRect();
    const scale =
      rect.width > 0
        ? this.width() / rect.width
        : 1;
    const localX =
      (event.clientX - rect.left) * scale;
    const plotWidth =
      this.width() -
      PADDING.left -
      PADDING.right;
    const ratio =
      count <= 1
        ? 0
        : (localX - PADDING.left) /
          (plotWidth / (count - 1));

    this.hoverIndex.set(
      Math.min(
        count - 1,
        Math.max(0, Math.round(ratio)),
      ),
    );
  }

  clearHover(): void {
    this.hoverIndex.set(null);
  }
}
