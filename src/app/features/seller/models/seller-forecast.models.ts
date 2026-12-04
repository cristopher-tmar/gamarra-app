/**
 * Contratos de la proyección del vendedor
 * (`GET /vendedor/analitica/predicciones`,
 * `/predicciones/:productoId` y
 * `/recomendaciones`).
 *
 * Son ESTIMACIONES del interés de los próximos
 * 7 días a partir del historial real; no son
 * ventas ni certezas.
 */

export type ForecastSufficiency =
  | 'DATOS_INSUFICIENTES'
  | 'BASICA'
  | 'COMPLETA';

export type ForecastTrend =
  | 'CRECIENTE'
  | 'ESTABLE'
  | 'DECRECIENTE'
  | 'DATOS_INSUFICIENTES';

export type ForecastConfidence =
  | 'BAJA'
  | 'MEDIA'
  | 'ALTA';

export type InterestLevel =
  | 'ALTO'
  | 'MEDIO'
  | 'BAJO';

export type StockRiskType =
  | 'SIN_STOCK_CON_INTERES'
  | 'INTERES_ALTO_STOCK_BAJO'
  | 'CRECIENTE_STOCK_BAJO'
  | 'STOCK_ALTO_INTERES_DECRECIENTE'
  | 'DATOS_INSUFICIENTES'
  | 'SIN_RIESGO_DETECTADO';

export type RecommendationPriority =
  | 'ALTA'
  | 'MEDIA'
  | 'BAJA';

export type RecommendationType =
  | 'CONSIDERAR_REPOSICION'
  | 'REVISAR_STOCK'
  | 'MANTENER_DISPONIBILIDAD'
  | 'AUMENTAR_VISIBILIDAD'
  | 'REVISAR_FOTOGRAFIA_O_DESCRIPCION'
  | 'OBSERVAR'
  | 'DATOS_INSUFICIENTES';

export interface DailyEventCounts {
  vistas: number;
  favoritos: number;
  favoritosEliminados: number;
  contactos: number;
  seleccionesBusqueda: number;
}

export interface DateRange {
  desde: string;
  hasta: string;
  dias: number;
}

export interface ForecastPeriod {
  /** ISO 8601 (UTC). */
  generadoEn: string;
  zonaHoraria: string;
  historial: DateRange;
  horizonte: DateRange;
}

export interface ForecastMethod {
  nombre: string;
  variable: string;
  pesos: Record<keyof DailyEventCounts, number>;
  parametros: {
    alfa: number;
    beta: number;
    phi: number;
  };
  umbrales: Record<string, number>;
  limitaciones: string[];
}

export interface ErrorMetrics {
  mae: number | null;
  wape: number | null;
  observaciones: number;
}

export interface ModelEvaluation {
  disponible: boolean;
  motivo: string | null;
  productosEvaluados: number;
  diasValidacion: number;
  modelo: ErrorMetrics | null;
  lineaBase: ErrorMetrics | null;
}

export interface ForecastRecommendation {
  tipo: RecommendationType;
  titulo: string;
  prioridad: RecommendationPriority;
  motivo: string;
  evidencia: string[];
  limitacion: string;
  periodo: DateRange;
  horizonteDias: number;
}

export interface ProductForecast {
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
  historial: {
    desde: string;
    hasta: string;
    diasObservados: number;
    diasConActividad: number;
    continuidad: number;
    totales: DailyEventCounts;
    interesTotal: number;
    interesReciente: number;
    eventosDePrueba: number;
  };
  suficiencia: {
    estado: ForecastSufficiency;
    motivo: string | null;
  };
  tendencia: {
    clasificacion: ForecastTrend;
    cambioSemanal: number | null;
    cambioSemanalPorcentual: number | null;
    diasUsados: number;
  };
  pronostico: {
    interesPronosticado: number;
    nivel: InterestLevel;
    variacionPorcentual: number | null;
    comparable: boolean;
    usaPatronSemanal: boolean;
  } | null;
  confianza: ForecastConfidence | null;
  validacion: ErrorMetrics | null;
  riesgoStock: {
    tipo: StockRiskType;
    nivel: 'ALTO' | 'MEDIO' | null;
    descripcion: string;
    limitacion: string;
  };
  recomendaciones: ForecastRecommendation[];
}

export interface SellerForecasts {
  periodo: ForecastPeriod;
  metodo: ForecastMethod;
  evaluacion: ModelEvaluation;
  resumen: {
    productos: number;
    porTendencia: Partial<Record<ForecastTrend, number>>;
    porConfianza: Partial<Record<ForecastConfidence | 'SIN_PRONOSTICO', number>>;
    porRiesgoStock: Partial<Record<StockRiskType, number>>;
  };
  pagina: number;
  limite: number;
  total: number;
  totalPaginas: number;
  productos: ProductForecast[];
}

export interface ProductForecastDetail {
  periodo: ForecastPeriod;
  metodo: ForecastMethod;
  producto: ProductForecast;
  serieHistorica: (DailyEventCounts & {
    fecha: string;
    interes: number;
  })[];
  pronosticoDiario: {
    fecha: string;
    interes: number;
  }[];
}

export interface RecommendationWithProduct
  extends ForecastRecommendation {
  producto: {
    productoId: number;
    codigo: string;
    nombre: string;
    imagenPrincipal: {
      id: number;
      url: string;
    } | null;
    stock: number;
    tendencia: ForecastTrend;
    confianza: ForecastConfidence | null;
  };
}

export interface SellerRecommendations {
  periodo: ForecastPeriod;
  total: number;
  porPrioridad: Record<RecommendationPriority, number>;
  recomendaciones: RecommendationWithProduct[];
}

export interface ForecastsQuery {
  page: number;
  limit: number;
  tendencia: ForecastTrend | null;
}
