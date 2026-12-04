/**
 * SOLO PARA PRUEBAS UNITARIAS.
 *
 * Construye respuestas con la forma exacta de
 * los contratos del API. Ningún archivo de la
 * aplicación importa este módulo.
 */
import {
  AnalyticsPeriod,
  AnalyticsProduct,
  AnalyticsSeriesPoint,
  MetricComparison,
  SellerAnalyticsProducts,
  SellerAnalyticsSeries,
  SellerAnalyticsSummary,
} from '@features/seller/models/seller-analytics.models';
import {
  ForecastMethod,
  ForecastPeriod,
  ModelEvaluation,
  ProductForecast,
  ProductForecastDetail,
  RecommendationPriority,
  RecommendationWithProduct,
  SellerForecasts,
  SellerRecommendations,
} from '@features/seller/models/seller-forecast.models';

export function testPeriod(
  dias = 30,
): AnalyticsPeriod {
  return {
    dias,
    zonaHoraria: 'America/Lima',
    desde: '2026-11-05',
    hasta: '2026-12-04',
    anteriorDesde: '2026-10-06',
    anteriorHasta: '2026-11-04',
  };
}

export function comparison(
  actual: number,
  anterior: number,
  variacionPorcentual: number | null,
  comparable = variacionPorcentual !== null,
): MetricComparison {
  return {
    actual,
    anterior,
    variacionPorcentual,
    comparable,
  };
}

export function testSummary(
  overrides: Partial<SellerAnalyticsSummary['metricas']> = {},
): SellerAnalyticsSummary {
  return {
    periodo: testPeriod(),
    metricas: {
      vistas: comparison(12, 8, 50),
      favoritos: comparison(3, 3, 0),
      favoritosEliminados: comparison(1, 0, null, false),
      contactos: comparison(2, 0, null, false),
      seleccionesBusqueda: comparison(0, 0, 0),
      interacciones: comparison(18, 12, 50),
      productosConActividad: comparison(4, 5, -20),
      ...overrides,
    },
    inventario: {
      productosRegistrados: 9,
      productosActivos: 7,
      favoritosActuales: 5,
    },
  };
}

export function testPoint(
  periodo: string,
  interacciones = 0,
): AnalyticsSeriesPoint {
  return {
    periodo,
    desde: periodo,
    hasta: periodo,
    vistas: interacciones,
    favoritos: 0,
    favoritosEliminados: 0,
    contactos: 0,
    seleccionesBusqueda: 0,
    interacciones,
  };
}

export function testSeries(
  puntos: AnalyticsSeriesPoint[],
): SellerAnalyticsSeries {
  return {
    periodo: testPeriod(puntos.length),
    agrupacion: 'dia',
    puntos,
  };
}

export function testProduct(
  productoId: number,
  overrides: Partial<AnalyticsProduct> = {},
): AnalyticsProduct {
  return {
    productoId,
    codigo: `PRB-${productoId}`,
    nombre: `Producto de prueba ${productoId}`,
    categoria: 'Polos',
    imagenPrincipal: null,
    tienda: {
      id: 1,
      codigo: 'TIE-PRB',
      nombre: 'Tienda de prueba',
    },
    stock: 5,
    estado: true,
    vistas: 0,
    favoritos: 0,
    favoritosEliminados: 0,
    contactos: 0,
    seleccionesBusqueda: 0,
    interacciones: 0,
    favoritosActuales: 0,
    tasaContacto: null,
    ...overrides,
  };
}

export function testProducts(
  productos: AnalyticsProduct[],
  total = productos.length,
  pagina = 1,
): SellerAnalyticsProducts {
  return {
    periodo: testPeriod(),
    pagina,
    limite: 10,
    total,
    totalPaginas: total === 0 ? 0 : Math.ceil(total / 10),
    orden: 'vistas',
    direccion: 'desc',
    productos,
  };
}

// ---------- Proyección (solo pruebas) ----------

export function testForecastPeriod(): ForecastPeriod {
  return {
    generadoEn: '2026-12-04T15:00:00.000Z',
    zonaHoraria: 'America/Lima',
    historial: { desde: '2026-10-09', hasta: '2026-12-03', dias: 56 },
    horizonte: { desde: '2026-12-04', hasta: '2026-12-10', dias: 7 },
  };
}

export function testMethod(): ForecastMethod {
  return {
    nombre: 'Método de prueba',
    variable: 'Interés diario de prueba.',
    pesos: {
      vistas: 1,
      favoritos: 4,
      favoritosEliminados: -2,
      contactos: 6,
      seleccionesBusqueda: 3,
    },
    parametros: { alfa: 0.5, beta: 0.3, phi: 0.9 },
    umbrales: {},
    limitaciones: ['Limitación de prueba.'],
  };
}

export function testProductForecast(
  productoId: number,
  overrides: Partial<ProductForecast> = {},
): ProductForecast {
  return {
    productoId,
    codigo: `PRB-${productoId}`,
    nombre: `Producto de prueba ${productoId}`,
    categoria: 'Polos',
    imagenPrincipal: null,
    tienda: { id: 1, codigo: 'TIE-PRB', nombre: 'Tienda de prueba' },
    stock: 10,
    estado: true,
    historial: {
      desde: '2026-10-09',
      hasta: '2026-12-03',
      diasObservados: 56,
      diasConActividad: 40,
      continuidad: 0.71,
      totales: {
        vistas: 120,
        favoritos: 4,
        favoritosEliminados: 1,
        contactos: 6,
        seleccionesBusqueda: 2,
      },
      interesTotal: 200,
      interesReciente: 30,
      eventosDePrueba: 0,
    },
    suficiencia: { estado: 'COMPLETA', motivo: null },
    tendencia: {
      clasificacion: 'CRECIENTE',
      cambioSemanal: 2.1,
      cambioSemanalPorcentual: 18.5,
      diasUsados: 28,
    },
    pronostico: {
      interesPronosticado: 34.5,
      nivel: 'ALTO',
      variacionPorcentual: 15,
      comparable: true,
      usaPatronSemanal: true,
    },
    confianza: 'MEDIA',
    validacion: { mae: 1.2, wape: 0.25, observaciones: 7 },
    riesgoStock: {
      tipo: 'SIN_RIESGO_DETECTADO',
      nivel: null,
      descripcion: 'No se detectó riesgo comercial de stock.',
      limitacion: 'No se registran ventas.',
    },
    recomendaciones: [],
    ...overrides,
  };
}

export function testInsufficientForecast(
  productoId: number,
  overrides: Partial<ProductForecast> = {},
): ProductForecast {
  return testProductForecast(productoId, {
    suficiencia: {
      estado: 'DATOS_INSUFICIENTES',
      motivo: 'Hay 3 día(s) de historial; se necesitan al menos 7.',
    },
    tendencia: {
      clasificacion: 'DATOS_INSUFICIENTES',
      cambioSemanal: null,
      cambioSemanalPorcentual: null,
      diasUsados: 0,
    },
    pronostico: null,
    confianza: null,
    validacion: null,
    riesgoStock: {
      tipo: 'DATOS_INSUFICIENTES',
      nivel: null,
      descripcion: 'No hay historial suficiente para evaluar el riesgo.',
      limitacion: 'No se registran ventas.',
    },
    ...overrides,
  });
}

export function testForecasts(
  productos: ProductForecast[],
  evaluacion: Partial<ModelEvaluation> = {},
): SellerForecasts {
  const porTendencia: SellerForecasts['resumen']['porTendencia'] = {};

  for (const producto of productos) {
    const clave = producto.tendencia.clasificacion;
    porTendencia[clave] = (porTendencia[clave] ?? 0) + 1;
  }

  return {
    periodo: testForecastPeriod(),
    metodo: testMethod(),
    evaluacion: {
      disponible: true,
      motivo: null,
      productosEvaluados: 1,
      diasValidacion: 7,
      modelo: { mae: 1.2, wape: 0.25, observaciones: 7 },
      lineaBase: { mae: 1.4, wape: 0.3, observaciones: 7 },
      ...evaluacion,
    },
    resumen: {
      productos: productos.length,
      porTendencia,
      porConfianza: {},
      porRiesgoStock: {},
    },
    pagina: 1,
    limite: 6,
    total: productos.length,
    totalPaginas: productos.length === 0 ? 0 : Math.ceil(productos.length / 6),
    productos,
  };
}

export function testRecommendation(
  productoId: number,
  prioridad: RecommendationPriority = 'ALTA',
): RecommendationWithProduct {
  return {
    tipo: 'CONSIDERAR_REPOSICION',
    titulo: 'Considerar reposición',
    prioridad,
    motivo: 'El producto tiene interés reciente, pero su stock es 0.',
    evidencia: ['Interés de los últimos 7 días: 12', 'Stock actual: 0'],
    limitacion: 'No se registran ventas.',
    periodo: { desde: '2026-10-09', hasta: '2026-12-03', dias: 56 },
    horizonteDias: 7,
    producto: {
      productoId,
      codigo: `PRB-${productoId}`,
      nombre: `Producto de prueba ${productoId}`,
      imagenPrincipal: null,
      stock: 0,
      tendencia: 'DATOS_INSUFICIENTES',
      confianza: null,
    },
  };
}

export function testRecommendations(
  recomendaciones: RecommendationWithProduct[],
): SellerRecommendations {
  return {
    periodo: testForecastPeriod(),
    total: recomendaciones.length,
    porPrioridad: {
      ALTA: recomendaciones.filter((r) => r.prioridad === 'ALTA').length,
      MEDIA: recomendaciones.filter((r) => r.prioridad === 'MEDIA').length,
      BAJA: recomendaciones.filter((r) => r.prioridad === 'BAJA').length,
    },
    recomendaciones,
  };
}

export function testForecastDetail(
  producto: ProductForecast,
): ProductForecastDetail {
  const dias = Array.from({ length: 14 }, (_, i) =>
    new Date(Date.UTC(2026, 10, 20 + i)).toISOString().slice(0, 10),
  );

  return {
    periodo: testForecastPeriod(),
    metodo: testMethod(),
    producto,
    serieHistorica: dias.map((fecha, i) => ({
      fecha,
      interes: i % 3,
      vistas: i % 3,
      favoritos: 0,
      favoritosEliminados: 0,
      contactos: 0,
      seleccionesBusqueda: 0,
    })),
    pronosticoDiario: producto.pronostico
      ? Array.from({ length: 7 }, (_, i) => ({
          fecha: `2026-12-${String(4 + i).padStart(2, '0')}`,
          interes: 4.9,
        }))
      : [],
  };
}
