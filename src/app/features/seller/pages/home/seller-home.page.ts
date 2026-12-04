import {
  Component,
  computed,
  inject,
  OnDestroy,
  signal,
} from '@angular/core';
import {
  Router,
} from '@angular/router';
import {
  IonContent,
  IonIcon,
} from '@ionic/angular';
import {
  addIcons,
} from 'ionicons';
import {
  addOutline,
  arrowForwardOutline,
  barChartOutline,
  cubeOutline,
  eyeOutline,
  gridOutline,
  imageOutline,
  logoWhatsapp,
  pulseOutline,
} from 'ionicons/icons';

import {
  SellerAnalyticsProducts,
  SellerAnalyticsSummary,
} from '@features/seller/models/seller-analytics.models';
import {
  SellerAnalyticsService,
} from '@features/seller/services/seller-analytics';
import {
  RemoteResource,
} from '@features/seller/utils/remote-resource';
import {
  countLabel,
  describeVariation,
  formatCount,
  formatPeriodRange,
} from '@features/seller/utils/seller-analytics-format';
import {
  UiEmptyStateComponent,
} from '@shared/components/ui-empty-state/ui-empty-state.component';
import {
  UiErrorStateComponent,
} from '@shared/components/ui-error-state/ui-error-state.component';
import {
  UiSkeletonComponent,
} from '@shared/components/ui-skeleton/ui-skeleton.component';

/** El Inicio resume siempre los últimos 30 días. */
export const HOME_PERIOD_DAYS = 30;

export const HOME_TOP_PRODUCTS = 5;

export interface HomeMetric {
  label: string;
  value: string;
  detail: string;
  icon: string;
  variant:
    | 'primary'
    | 'success';
}

export function buildHomeMetrics(
  summary: SellerAnalyticsSummary,
): HomeMetric[] {
  const { metricas, inventario } = summary;

  const compared = (
    comparison: SellerAnalyticsSummary['metricas']['vistas'],
  ): string => {
    const variation =
      describeVariation(comparison);

    return variation.tone === 'none'
      ? variation.label
      : `${variation.label} frente a los 30 días anteriores`;
  };

  return [
    {
      label: 'Productos activos',
      value: formatCount(inventario.productosActivos),
      detail: `${formatCount(inventario.productosRegistrados)} productos registrados`,
      icon: 'cube-outline',
      variant: 'primary',
    },
    {
      label: 'Vistas',
      value: formatCount(metricas.vistas.actual),
      detail: compared(metricas.vistas),
      icon: 'eye-outline',
      variant: 'success',
    },
    {
      label: 'Contactos por WhatsApp',
      value: formatCount(metricas.contactos.actual),
      detail: compared(metricas.contactos),
      icon: 'logo-whatsapp',
      variant: 'success',
    },
    {
      label: 'Interacciones totales',
      value: formatCount(metricas.interacciones.actual),
      detail: compared(metricas.interacciones),
      icon: 'pulse-outline',
      variant: 'success',
    },
  ];
}

/**
 * Inicio del vendedor: resumen real de los
 * últimos 30 días y los productos con más
 * interacciones. El detalle completo está en
 * /vendedor/dashboard.
 */
@Component({
  selector: 'app-seller-home',
  templateUrl:
    './seller-home.page.html',
  styleUrls: [
    './seller-home.page.scss',
  ],
  imports: [
    IonContent,
    IonIcon,
    UiEmptyStateComponent,
    UiErrorStateComponent,
    UiSkeletonComponent,
  ],
})
export class SellerHomePage
implements OnDestroy {
  private readonly router =
    inject(Router);

  private readonly analytics =
    inject(SellerAnalyticsService);

  readonly summary =
    new RemoteResource<SellerAnalyticsSummary>(
      'No pudimos cargar el resumen de tu tienda',
    );

  readonly topProducts =
    new RemoteResource<SellerAnalyticsProducts>(
      'No pudimos cargar tus productos con más interés',
    );

  readonly brokenImages =
    signal<ReadonlySet<number>>(new Set());

  readonly metrics = computed(() => {
    const summary = this.summary.data();

    return summary
      ? buildHomeMetrics(summary)
      : [];
  });

  readonly periodLabel = computed(() => {
    const period =
      this.summary.data()?.periodo;

    return period
      ? formatPeriodRange(period)
      : null;
  });

  /** Solo productos con al menos una interacción. */
  readonly rankedProducts = computed(() =>
    (this.topProducts.data()?.productos ?? [])
      .filter(
        (product) => product.interacciones > 0,
      ),
  );

  readonly formatCount = formatCount;

  readonly countLabel = countLabel;

  constructor() {
    addIcons({
      addOutline,
      arrowForwardOutline,
      barChartOutline,
      cubeOutline,
      eyeOutline,
      gridOutline,
      imageOutline,
      logoWhatsapp,
      pulseOutline,
    });
  }

  ionViewWillEnter(): void {
    this.loadSummary();
    this.loadTopProducts();
  }

  ngOnDestroy(): void {
    this.summary.cancel();
    this.topProducts.cancel();
  }

  loadSummary(): void {
    this.summary.load(
      `${HOME_PERIOD_DAYS}`,
      () =>
        this.analytics.getSummary(
          HOME_PERIOD_DAYS,
        ),
    );
  }

  loadTopProducts(): void {
    this.topProducts.load(
      `${HOME_PERIOD_DAYS}`,
      () =>
        this.analytics.getProducts({
          dias: HOME_PERIOD_DAYS,
          page: 1,
          limit: HOME_TOP_PRODUCTS,
          orden: 'interacciones',
          direccion: 'desc',
        }),
    );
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

  goToProducts(): void {
    void this.router.navigate([
      '/vendedor/productos',
    ]);
  }

  createProduct(): void {
    void this.router.navigate([
      '/vendedor/productos/nuevo',
    ]);
  }

  goToDashboard(): void {
    void this.router.navigate([
      '/vendedor/dashboard',
    ]);
  }
}
