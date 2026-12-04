import {
  Component,
  computed,
  inject,
  OnDestroy,
  signal,
} from '@angular/core';
import {
  ActivatedRoute,
  RouterLink,
} from '@angular/router';
import {
  IonContent,
  IonIcon,
} from '@ionic/angular';
import {
  addIcons,
} from 'ionicons';
import {
  arrowBackOutline,
  flaskOutline,
  helpCircleOutline,
  imageOutline,
  removeOutline,
  sparklesOutline,
  trendingDownOutline,
  trendingUpOutline,
} from 'ionicons/icons';
import {
  throwError,
} from 'rxjs';

import {
  SellerForecastChartComponent,
} from '@features/seller/components/seller-forecast-chart/seller-forecast-chart.component';
import {
  ProductForecastDetail,
} from '@features/seller/models/seller-forecast.models';
import {
  SellerAnalyticsService,
} from '@features/seller/services/seller-analytics';
import {
  RemoteResource,
} from '@features/seller/utils/remote-resource';
import {
  countLabel,
  formatCount,
  formatPeriodRange,
} from '@features/seller/utils/seller-analytics-format';
import {
  CONFIDENCE_HELP,
  CONFIDENCE_LABELS,
  describeExpectedChange,
  describeWeeklyChange,
  formatDecimal,
  formatGeneratedAt,
  formatWape,
  PRIORITY_LABELS,
  STOCK_RISK_LABELS,
  TREND_ICONS,
  TREND_LABELS,
} from '@features/seller/utils/seller-forecast-format';
import {
  UiErrorStateComponent,
} from '@shared/components/ui-error-state/ui-error-state.component';
import {
  UiSkeletonComponent,
} from '@shared/components/ui-skeleton/ui-skeleton.component';

/**
 * Detalle de la proyección de un producto: lo
 * observado, la estimación, el riesgo de stock,
 * las recomendaciones y sus limitaciones.
 */
@Component({
  selector: 'app-seller-forecast-detail',
  templateUrl:
    './seller-forecast-detail.page.html',
  styleUrls: [
    './seller-forecast-detail.page.scss',
  ],
  imports: [
    IonContent,
    IonIcon,
    RouterLink,
    SellerForecastChartComponent,
    UiErrorStateComponent,
    UiSkeletonComponent,
  ],
})
export class SellerForecastDetailPage
implements OnDestroy {
  private readonly route =
    inject(ActivatedRoute);

  private readonly analytics =
    inject(SellerAnalyticsService);

  readonly detail =
    new RemoteResource<ProductForecastDetail>(
      'No pudimos cargar la proyección del producto',
    );

  readonly imageBroken = signal(false);

  readonly trendLabels = TREND_LABELS;
  readonly trendIcons = TREND_ICONS;
  readonly confidenceLabels = CONFIDENCE_LABELS;
  readonly confidenceHelp = CONFIDENCE_HELP;
  readonly riskLabels = STOCK_RISK_LABELS;
  readonly priorityLabels = PRIORITY_LABELS;
  readonly formatCount = formatCount;
  readonly formatDecimal = formatDecimal;
  readonly formatWape = formatWape;
  readonly formatPeriodRange = formatPeriodRange;
  readonly countLabel = countLabel;
  readonly describeExpectedChange =
    describeExpectedChange;
  readonly describeWeeklyChange =
    describeWeeklyChange;

  readonly generatedAt = computed(() => {
    const data = this.detail.data();

    return data
      ? formatGeneratedAt(data.periodo.generadoEn)
      : null;
  });

  readonly continuityPercent = computed(() => {
    const continuity =
      this.detail.data()?.producto.historial.continuidad;

    return continuity === undefined
      ? null
      : Math.round(continuity * 100);
  });

  constructor() {
    addIcons({
      arrowBackOutline,
      flaskOutline,
      helpCircleOutline,
      imageOutline,
      removeOutline,
      sparklesOutline,
      trendingDownOutline,
      trendingUpOutline,
    });
  }

  ionViewWillEnter(): void {
    this.load();
  }

  ngOnDestroy(): void {
    this.detail.cancel();
  }

  load(): void {
    const productId = Number(
      this.route.snapshot.paramMap.get('productoId'),
    );

    this.imageBroken.set(false);

    if (!Number.isInteger(productId) || productId <= 0) {
      this.detail.load(
        'invalido',
        () => throwError(() => new Error('Producto no válido')),
      );

      return;
    }

    this.detail.load(
      `${productId}`,
      () => this.analytics.getProductForecast(productId),
    );
  }
}
