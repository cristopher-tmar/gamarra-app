/**
 * Contratos de la analítica histórica del
 * vendedor (`GET /vendedor/analitica/*`).
 *
 * Copian exactamente las respuestas del API.
 * Son métricas de eventos reales de los
 * productos del comerciante autenticado durante
 * el periodo consultado; no son predicciones.
 */

export type AnalyticsGrouping =
  | 'dia'
  | 'semana';

export type AnalyticsProductOrder =
  | 'vistas'
  | 'favoritos'
  | 'contactos'
  | 'interacciones'
  | 'stock'
  | 'nombre';

export type AnalyticsDirection =
  | 'asc'
  | 'desc';

export interface AnalyticsPeriod {
  dias: number;
  zonaHoraria: string;
  /** Primer día del periodo (YYYY-MM-DD, hora local). */
  desde: string;
  /** Último día del periodo, inclusive (hoy). */
  hasta: string;
  anteriorDesde: string;
  anteriorHasta: string;
}

export interface MetricComparison {
  actual: number;
  anterior: number;
  /** `null` cuando no hay base comparable. */
  variacionPorcentual: number | null;
  comparable: boolean;
}

export interface EventMetrics {
  /** PRODUCTO_VISTO */
  vistas: number;
  /** FAVORITO_AGREGADO */
  favoritos: number;
  /** FAVORITO_ELIMINADO */
  favoritosEliminados: number;
  /** CONTACTO_WHATSAPP */
  contactos: number;
  /** RESULTADO_SELECCIONADO */
  seleccionesBusqueda: number;
  /** Suma de los cinco anteriores. */
  interacciones: number;
}

export type EventMetricName =
  keyof EventMetrics;

export interface SellerAnalyticsSummary {
  periodo: AnalyticsPeriod;
  metricas: {
    [K in EventMetricName]: MetricComparison;
  } & {
    productosConActividad: MetricComparison;
  };
  inventario: {
    productosRegistrados: number;
    productosActivos: number;
    favoritosActuales: number;
  };
}

export interface AnalyticsSeriesPoint
  extends EventMetrics {
  /** Día o lunes de la semana ISO. */
  periodo: string;
  desde: string;
  hasta: string;
}

export interface SellerAnalyticsSeries {
  periodo: AnalyticsPeriod;
  agrupacion: AnalyticsGrouping;
  puntos: AnalyticsSeriesPoint[];
}

export interface AnalyticsProduct
  extends EventMetrics {
  productoId: number;
  codigo: string;
  nombre: string;
  categoria: string;
  imagenPrincipal: {
    id: number;
    url: string;
  } | null;
  tienda: {
    id: number;
    codigo: string;
    nombre: string;
  };
  stock: number;
  estado: boolean;
  favoritosActuales: number;
  /** Contactos por cada 100 vistas; `null` sin vistas. */
  tasaContacto: number | null;
}

export interface SellerAnalyticsProducts {
  periodo: AnalyticsPeriod;
  pagina: number;
  limite: number;
  total: number;
  totalPaginas: number;
  orden: AnalyticsProductOrder;
  direccion: AnalyticsDirection;
  productos: AnalyticsProduct[];
}

export interface AnalyticsProductsQuery {
  dias: number;
  page: number;
  limit: number;
  orden: AnalyticsProductOrder;
  direccion: AnalyticsDirection;
}
