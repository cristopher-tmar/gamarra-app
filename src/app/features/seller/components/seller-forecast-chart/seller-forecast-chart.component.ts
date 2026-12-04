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
  niceMax,
} from '@features/seller/components/seller-trend-chart/seller-trend-chart.component';
import {
  formatShortDate,
} from '@features/seller/utils/seller-analytics-format';
import {
  formatDecimal,
} from '@features/seller/utils/seller-forecast-format';

export interface ForecastChartPoint {
  fecha: string;
  interes: number;
}

interface PlotPoint extends ForecastChartPoint {
  kind: 'observado' | 'estimado';
  x: number;
  y: number;
}

const HEIGHT = 220;
const PADDING = {
  top: 16,
  right: 16,
  bottom: 30,
  left: 40,
};

/**
 * Interés diario observado (línea continua) y
 * estimado (línea punteada), separados por "Hoy".
 */
@Component({
  selector: 'app-seller-forecast-chart',
  templateUrl:
    './seller-forecast-chart.component.html',
  styleUrls: [
    './seller-forecast-chart.component.scss',
  ],
})
export class SellerForecastChartComponent {
  readonly history =
    input.required<ForecastChartPoint[]>();

  readonly forecast =
    input<ForecastChartPoint[]>([]);

  readonly width = signal(640);
  readonly showTable = signal(false);
  readonly hoverIndex =
    signal<number | null>(null);

  readonly height = HEIGHT;
  readonly padding = PADDING;
  readonly formatDecimal = formatDecimal;
  readonly formatShortDate = formatShortDate;

  readonly yMax = computed(() =>
    niceMax(
      Math.max(
        0,
        ...this.history().map((p) => p.interes),
        ...this.forecast().map((p) => p.interes),
      ),
    ),
  );

  readonly points = computed<PlotPoint[]>(() => {
    const all = [
      ...this.history().map((p) => ({ ...p, kind: 'observado' as const })),
      ...this.forecast().map((p) => ({ ...p, kind: 'estimado' as const })),
    ];
    const plotWidth =
      this.width() - PADDING.left - PADDING.right;
    const plotHeight =
      HEIGHT - PADDING.top - PADDING.bottom;
    const step =
      all.length > 1 ? plotWidth / (all.length - 1) : 0;

    return all.map((point, index) => ({
      ...point,
      x: PADDING.left + step * index,
      y:
        PADDING.top +
        plotHeight -
        (plotHeight * Math.max(0, point.interes)) / this.yMax(),
    }));
  });

  readonly observedPath = computed(() =>
    this.toPath(
      this.points().filter((p) => p.kind === 'observado'),
    ),
  );

  /** Empieza en el último día observado para que la línea sea continua. */
  readonly estimatedPath = computed(() => {
    const points = this.points();
    const firstEstimate = points.findIndex(
      (p) => p.kind === 'estimado',
    );

    if (firstEstimate < 0) {
      return '';
    }

    return this.toPath(
      points.slice(Math.max(0, firstEstimate - 1)),
    );
  });

  readonly todayX = computed(() => {
    const first = this.points().find(
      (p) => p.kind === 'estimado',
    );

    return first ? first.x : null;
  });

  readonly yTicks = computed(() =>
    [0, 0.5, 1].map((fraction) => {
      const value = this.yMax() * fraction;
      const plotHeight =
        HEIGHT - PADDING.top - PADDING.bottom;

      return {
        value,
        y: PADDING.top + plotHeight - plotHeight * fraction,
      };
    }),
  );

  readonly xTicks = computed(() => {
    const points = this.points();
    const maxLabels = this.width() < 480 ? 4 : 7;
    const step = Math.max(
      1,
      Math.ceil(points.length / maxLabels),
    );

    return points.filter(
      (_, index) => index % step === 0,
    );
  });

  readonly hovered = computed(() => {
    const index = this.hoverIndex();

    return index === null
      ? null
      : this.points()[index] ?? null;
  });

  private readonly host =
    inject<ElementRef<HTMLElement>>(ElementRef);

  constructor() {
    const destroyRef = inject(DestroyRef);

    afterNextRender(() => {
      if (typeof ResizeObserver === 'undefined') {
        return;
      }

      const observer = new ResizeObserver((entries) => {
        const entryWidth =
          entries[0]?.contentRect.width ?? 0;

        if (entryWidth > 0) {
          this.width.set(Math.round(entryWidth));
        }
      });
      const plot =
        this.host.nativeElement.querySelector(
          '.forecast-chart__plot',
        );

      if (plot) {
        observer.observe(plot);
      }

      destroyRef.onDestroy(() => observer.disconnect());
    });
  }

  toggleTable(): void {
    this.showTable.update((value) => !value);
  }

  onPointerMove(
    event: PointerEvent,
  ): void {
    const target =
      event.currentTarget as SVGElement | null;
    const points = this.points();

    if (!target || points.length === 0) {
      return;
    }

    const rect = target.getBoundingClientRect();
    const scale =
      rect.width > 0 ? this.width() / rect.width : 1;
    const localX = (event.clientX - rect.left) * scale;
    let nearest = 0;

    points.forEach((point, index) => {
      if (
        Math.abs(point.x - localX) <
        Math.abs(points[nearest].x - localX)
      ) {
        nearest = index;
      }
    });

    this.hoverIndex.set(nearest);
  }

  clearHover(): void {
    this.hoverIndex.set(null);
  }

  private toPath(
    points: PlotPoint[],
  ): string {
    return points
      .map(
        (point, index) =>
          `${index === 0 ? 'M' : 'L'}${point.x.toFixed(1)},${point.y.toFixed(1)}`,
      )
      .join(' ');
  }
}
