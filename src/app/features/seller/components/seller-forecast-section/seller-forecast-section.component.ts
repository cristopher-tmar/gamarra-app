import {
  Component,
  computed,
  inject,
  OnDestroy,
  OnInit,
  signal,
} from '@angular/core';
import {
  RouterLink,
} from '@angular/router';
import {
  IonIcon,
} from '@ionic/angular';
import {
  addIcons,
} from 'ionicons';
import {
  alertCircleOutline,
  arrowForwardOutline,
  chevronBackOutline,
  chevronForwardOutline,
  flaskOutline,
  helpCircleOutline,
  imageOutline,
  removeOutline,
  sparklesOutline,
  trendingDownOutline,
  trendingUpOutline,
} from 'ionicons/icons';

import {
  ForecastTrend,
  SellerForecasts,
  SellerRecommendations,
} from '@features/seller/models/seller-forecast.models';
import {
  SellerAnalyticsService,
} from '@features/seller/services/seller-analytics';
import {
  RemoteResource,
} from '@features/seller/utils/remote-resource';
import {
  formatCount,
  formatPeriodRange,
} from '@features/seller/utils/seller-analytics-format';
import {
  CONFIDENCE_HELP,
  CONFIDENCE_LABELS,
  describeEvaluation,
  describeExpectedChange,
  formatDecimal,
  formatGeneratedAt,
  PRIORITY_LABELS,
  STOCK_RISK_LABELS,
  TREND_ICONS,
  TREND_LABELS,
} from '@features/seller/utils/seller-forecast-format';
import {
  UiEmptyStateComponent,
} from '@shared/components/ui-empty-state/ui-empty-state.component';
import {
  UiErrorStateComponent,
} from '@shared/components/ui-error-state/ui-error-state.component';
import {
  UiSkeletonComponent,
} from '@shared/components/ui-skeleton/ui-skeleton.component';

export const FORECAST_PAGE_SIZE = 6;
export const RECOMMENDATIONS_LIMIT = 5;

export const TREND_FILTERS: {
  value: ForecastTrend | null;
  label: string;
}[] = [
  { value: null, label: 'Todos' },
  { value: 'CRECIENTE', label: 'Crecientes' },
  { value: 'ESTABLE', label: 'Estables' },
  { value: 'DECRECIENTE', label: 'Decrecientes' },
  { value: 'DATOS_INSUFICIENTES', label: 'Datos insuficientes' },
];

/**
 * Sección "Proyección" del dashboard: estimación
 * de los próximos 7 días, separada visualmente de
 * la analítica histórica.
 */
@Component({
  selector: 'app-seller-forecast-section',
  templateUrl:
    './seller-forecast-section.component.html',
  styleUrls: [
    './seller-forecast-section.component.scss',
  ],
  imports: [
    IonIcon,
    RouterLink,
    UiEmptyStateComponent,
    UiErrorStateComponent,
    UiSkeletonComponent,
  ],
})
export class SellerForecastSectionComponent
implements OnInit, OnDestroy {
  private readonly analytics =
    inject(SellerAnalyticsService);

  readonly filters = TREND_FILTERS;
  readonly trendLabels = TREND_LABELS;
  readonly trendIcons = TREND_ICONS;
  readonly confidenceLabels = CONFIDENCE_LABELS;
  readonly confidenceHelp = CONFIDENCE_HELP;
  readonly riskLabels = STOCK_RISK_LABELS;
  readonly priorityLabels = PRIORITY_LABELS;
  readonly formatDecimal = formatDecimal;
  readonly formatCount = formatCount;
  readonly describeExpectedChange =
    describeExpectedChange;

  readonly trend =
    signal<ForecastTrend | null>(null);

  readonly page = signal(1);

  readonly brokenImages =
    signal<ReadonlySet<number>>(new Set());

  readonly forecasts =
    new RemoteResource<SellerForecasts>(
      'No pudimos calcular la proyección',
    );

  readonly recommendations =
    new RemoteResource<SellerRecommendations>(
      'No pudimos cargar las recomendaciones',
    );

  readonly meta = computed(() => {
    const period =
      this.forecasts.data()?.periodo ??
      this.recommendations.data()?.periodo;

    return period
      ? {
          generated: formatGeneratedAt(period.generadoEn),
          history: `${formatPeriodRange(period.historial)} (${period.historial.dias} días completos)`,
          horizon: formatPeriodRange(period.horizonte),
          horizonDays: period.horizonte.dias,
        }
      : null;
  });

  readonly evaluation = computed(() => {
    const data = this.forecasts.data();

    return data
      ? describeEvaluation(data.evaluacion)
      : null;
  });

  /** Ningún producto tiene historial suficiente. */
  readonly allInsufficient = computed(() => {
    const data = this.forecasts.data();

    return (
      !!data &&
      data.resumen.productos > 0 &&
      (data.resumen.porTendencia.DATOS_INSUFICIENTES ?? 0) ===
        data.resumen.productos
    );
  });

  readonly hasTestData = computed(() =>
    (this.forecasts.data()?.productos ?? []).some(
      (product) => product.historial.eventosDePrueba > 0,
    ),
  );

  constructor() {
    addIcons({
      alertCircleOutline,
      arrowForwardOutline,
      chevronBackOutline,
      chevronForwardOutline,
      flaskOutline,
      helpCircleOutline,
      imageOutline,
      removeOutline,
      sparklesOutline,
      trendingDownOutline,
      trendingUpOutline,
    });
  }

  ngOnInit(): void {
    this.reload();
  }

  ngOnDestroy(): void {
    this.forecasts.cancel();
    this.recommendations.cancel();
  }

  reload(): void {
    this.loadForecasts();
    this.loadRecommendations();
  }

  loadForecasts(): void {
    const query = {
      page: this.page(),
      limit: FORECAST_PAGE_SIZE,
      tendencia: this.trend(),
    };

    this.forecasts.load(
      JSON.stringify(query),
      () => this.analytics.getForecasts(query),
    );
  }

  loadRecommendations(): void {
    this.recommendations.load(
      `${RECOMMENDATIONS_LIMIT}`,
      () =>
        this.analytics.getRecommendations(
          RECOMMENDATIONS_LIMIT,
        ),
    );
  }

  selectTrend(
    value: ForecastTrend | null,
  ): void {
    if (value === this.trend()) {
      return;
    }

    this.trend.set(value);
    this.page.set(1);
    this.loadForecasts();
  }

  countFor(
    value: ForecastTrend | null,
  ): number | null {
    const summary =
      this.forecasts.data()?.resumen;

    if (!summary) {
      return null;
    }

    return value === null
      ? summary.productos
      : summary.porTendencia[value] ?? 0;
  }

  goToPage(
    page: number,
  ): void {
    const totalPages =
      this.forecasts.data()?.totalPaginas ?? 1;

    if (
      page < 1 ||
      page > totalPages ||
      page === this.page()
    ) {
      return;
    }

    this.page.set(page);
    this.loadForecasts();
  }

  hasImage(
    productId: number,
    url: string | null | undefined,
  ): boolean {
    return (
      !!url &&
      !this.brokenImages().has(productId)
    );
  }

  markImageBroken(
    productId: number,
  ): void {
    const next = new Set(this.brokenImages());
    next.add(productId);
    this.brokenImages.set(next);
  }
}
