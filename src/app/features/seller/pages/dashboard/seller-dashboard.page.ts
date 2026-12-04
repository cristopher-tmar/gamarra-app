import {
  Component,
  computed,
  inject,
  OnDestroy,
  signal,
  viewChild,
} from '@angular/core';
import {
  IonContent,
  IonIcon,
} from '@ionic/angular';
import {
  addIcons,
} from 'ionicons';
import {
  arrowDownOutline,
  arrowUpOutline,
  barChartOutline,
  chevronBackOutline,
  chevronForwardOutline,
  cubeOutline,
  imageOutline,
  informationCircleOutline,
  refreshOutline,
} from 'ionicons/icons';

import {
  UiEmptyStateComponent,
} from '@shared/components/ui-empty-state/ui-empty-state.component';
import {
  UiErrorStateComponent,
} from '@shared/components/ui-error-state/ui-error-state.component';
import {
  UiSkeletonComponent,
} from '@shared/components/ui-skeleton/ui-skeleton.component';
import {
  SellerForecastSectionComponent,
} from '@features/seller/components/seller-forecast-section/seller-forecast-section.component';
import {
  SellerTrendChartComponent,
} from '@features/seller/components/seller-trend-chart/seller-trend-chart.component';
import {
  AnalyticsDirection,
  AnalyticsGrouping,
  AnalyticsProductOrder,
  MetricComparison,
  SellerAnalyticsProducts,
  SellerAnalyticsSeries,
  SellerAnalyticsSummary,
} from '@features/seller/models/seller-analytics.models';
import {
  SellerAnalyticsService,
} from '@features/seller/services/seller-analytics';
import {
  RemoteResource,
} from '@features/seller/utils/remote-resource';
import {
  describeVariation,
  formatContactRate,
  formatCount,
  formatPeriodRange,
  VariationText,
} from '@features/seller/utils/seller-analytics-format';

export type AnalyticsPeriodDays =
  | 7
  | 30
  | 90;

export const PERIOD_OPTIONS: {
  days: AnalyticsPeriodDays;
  label: string;
}[] = [
  { days: 7, label: '7 días' },
  { days: 30, label: '30 días' },
  { days: 90, label: '90 días' },
];

/** 7 y 30 días por día; 90 días por semana ISO. */
export function groupingForDays(
  days: number,
): AnalyticsGrouping {
  return days > 30 ? 'semana' : 'dia';
}

export const PRODUCT_ORDER_OPTIONS: {
  value: AnalyticsProductOrder;
  label: string;
}[] = [
  { value: 'vistas', label: 'Vistas' },
  { value: 'favoritos', label: 'Favoritos' },
  { value: 'contactos', label: 'Contactos' },
  { value: 'interacciones', label: 'Interacciones' },
  { value: 'stock', label: 'Stock' },
  { value: 'nombre', label: 'Nombre' },
];

export const PRODUCTS_PAGE_SIZE = 10;

export interface SummaryCard {
  key: string;
  label: string;
  value: string;
  help: string;
  /** `null` en métricas de estado actual (sin comparación). */
  variation: VariationText | null;
  note: string | null;
}

export const METRIC_HELP = {
  vistas:
    'Veces que se abrió el detalle de tus productos. Si la misma persona abre el mismo producto otra vez en menos de 30 minutos, no se vuelve a contar.',
  favoritos:
    'Veces que alguien guardó uno de tus productos en favoritos.',
  contactos:
    'Veces que alguien tocó el botón de WhatsApp en uno de tus productos.',
  seleccionesBusqueda:
    'Veces que alguien abrió uno de tus productos desde los resultados de una búsqueda.',
  interacciones:
    'Suma de vistas, favoritos agregados, favoritos eliminados, contactos y selecciones desde búsquedas.',
  productosConActividad:
    'Productos tuyos con al menos una interacción en el periodo.',
  productosRegistrados:
    'Todos tus productos, activos e inactivos. Es el estado actual, no depende del periodo.',
  productosActivos:
    'Productos visibles en el catálogo. Es el estado actual, no depende del periodo.',
  tasaContacto:
    'Cantidad de contactos generados por cada 100 vistas. Puede superar 100 si un producto recibe varios contactos a partir de sus vistas. No es una tasa de ventas.',
} as const;

export function buildSummaryCards(
  summary: SellerAnalyticsSummary,
): SummaryCard[] {
  const { metricas, inventario } = summary;

  const compared = (
    key: keyof typeof metricas,
    label: string,
    note: string | null = null,
  ): SummaryCard => {
    const comparison: MetricComparison =
      metricas[key];

    return {
      key,
      label,
      value: formatCount(comparison.actual),
      help: METRIC_HELP[key as keyof typeof METRIC_HELP],
      variation: describeVariation(comparison),
      note,
    };
  };

  return [
    compared('vistas', 'Vistas'),
    compared(
      'favoritos',
      'Favoritos agregados',
      `${formatCount(metricas.favoritosEliminados.actual)} eliminados en el periodo`,
    ),
    compared('contactos', 'Contactos por WhatsApp'),
    compared(
      'seleccionesBusqueda',
      'Selecciones desde búsquedas',
    ),
    compared('interacciones', 'Interacciones totales'),
    compared(
      'productosConActividad',
      'Productos con actividad',
    ),
    {
      key: 'productosRegistrados',
      label: 'Productos registrados',
      value: formatCount(inventario.productosRegistrados),
      help: METRIC_HELP.productosRegistrados,
      variation: null,
      note: 'Estado actual del catálogo',
    },
    {
      key: 'productosActivos',
      label: 'Productos activos',
      value: formatCount(inventario.productosActivos),
      help: METRIC_HELP.productosActivos,
      variation: null,
      note: 'Estado actual del catálogo',
    },
  ];
}

/**
 * Dashboard del vendedor: analítica histórica
 * real de los productos del comerciante
 * autenticado (`/vendedor/analitica/*`).
 *
 * Cada sección carga por separado y muestra su
 * propio estado de carga, vacío o error. Los
 * datos se vuelven a pedir cada vez que se entra
 * a la pantalla.
 */
@Component({
  selector: 'app-seller-dashboard',
  templateUrl:
    './seller-dashboard.page.html',
  styleUrls: [
    './seller-dashboard.page.scss',
  ],
  imports: [
    IonContent,
    IonIcon,
    SellerForecastSectionComponent,
    SellerTrendChartComponent,
    UiEmptyStateComponent,
    UiErrorStateComponent,
    UiSkeletonComponent,
  ],
})
export class SellerDashboardPage
implements OnDestroy {
  private readonly analytics =
    inject(SellerAnalyticsService);

  /** Proyección (estimación); no depende del periodo histórico. */
  private readonly forecastSection =
    viewChild(SellerForecastSectionComponent);

  readonly periodOptions = PERIOD_OPTIONS;

  readonly orderOptions =
    PRODUCT_ORDER_OPTIONS;

  readonly metricHelp = METRIC_HELP;

  readonly days =
    signal<AnalyticsPeriodDays>(30);

  readonly grouping = computed(() =>
    groupingForDays(this.days()),
  );

  readonly page = signal(1);

  readonly order =
    signal<AnalyticsProductOrder>('vistas');

  readonly direction =
    signal<AnalyticsDirection>('desc');

  readonly openHelp =
    signal<string | null>(null);

  readonly brokenImages =
    signal<ReadonlySet<number>>(new Set());

  readonly summary =
    new RemoteResource<SellerAnalyticsSummary>(
      'No pudimos cargar el resumen de tu tienda',
    );

  readonly series =
    new RemoteResource<SellerAnalyticsSeries>(
      'No pudimos cargar la evolución de tu tienda',
    );

  readonly products =
    new RemoteResource<SellerAnalyticsProducts>(
      'No pudimos cargar el rendimiento de tus productos',
    );

  readonly cards = computed(() => {
    const summary = this.summary.data();

    return summary
      ? buildSummaryCards(summary)
      : [];
  });

  readonly periodLabel = computed(() => {
    const period =
      this.summary.data()?.periodo ??
      this.series.data()?.periodo ??
      this.products.data()?.periodo;

    return period
      ? formatPeriodRange(period)
      : null;
  });

  readonly formatCount = formatCount;

  readonly formatContactRate =
    formatContactRate;

  constructor() {
    addIcons({
      arrowDownOutline,
      arrowUpOutline,
      barChartOutline,
      chevronBackOutline,
      chevronForwardOutline,
      cubeOutline,
      imageOutline,
      informationCircleOutline,
      refreshOutline,
    });
  }

  /**
   * Ionic conserva la página en caché: se
   * recarga cada vez que el vendedor vuelve (por
   * ejemplo, después de usar el modo cliente).
   */
  ionViewWillEnter(): void {
    this.refresh();
  }

  /** Histórico del periodo y proyección. */
  refresh(): void {
    this.loadAll();
    this.forecastSection()?.reload();
  }

  ngOnDestroy(): void {
    this.summary.cancel();
    this.series.cancel();
    this.products.cancel();
  }

  loadAll(): void {
    this.loadSummary();
    this.loadSeries();
    this.loadProducts();
  }

  loadSummary(): void {
    const days = this.days();

    this.summary.load(
      `${days}`,
      () => this.analytics.getSummary(days),
    );
  }

  loadSeries(): void {
    const days = this.days();
    const grouping = this.grouping();

    this.series.load(
      `${days}:${grouping}`,
      () =>
        this.analytics.getSeries(
          days,
          grouping,
        ),
    );
  }

  loadProducts(): void {
    const query = {
      dias: this.days(),
      page: this.page(),
      limit: PRODUCTS_PAGE_SIZE,
      orden: this.order(),
      direccion: this.direction(),
    };

    this.products.load(
      JSON.stringify(query),
      () => this.analytics.getProducts(query),
    );
  }

  selectPeriod(
    days: AnalyticsPeriodDays,
  ): void {
    if (days === this.days()) {
      return;
    }

    this.days.set(days);
    this.page.set(1);
    this.loadAll();
  }

  selectOrder(
    value: string,
  ): void {
    const option = this.orderOptions.find(
      (item) => item.value === value,
    );

    if (!option || option.value === this.order()) {
      return;
    }

    this.order.set(option.value);
    // El nombre se lee mejor de la A a la Z.
    this.direction.set(
      option.value === 'nombre' ? 'asc' : 'desc',
    );
    this.page.set(1);
    this.loadProducts();
  }

  toggleDirection(): void {
    this.direction.update((value) =>
      value === 'asc' ? 'desc' : 'asc',
    );
    this.page.set(1);
    this.loadProducts();
  }

  goToPage(
    page: number,
  ): void {
    const totalPages =
      this.products.data()?.totalPaginas ?? 1;

    if (
      page < 1 ||
      page > totalPages ||
      page === this.page()
    ) {
      return;
    }

    this.page.set(page);
    this.loadProducts();
  }

  toggleHelp(
    key: string,
  ): void {
    this.openHelp.update((current) =>
      current === key ? null : key,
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
}
