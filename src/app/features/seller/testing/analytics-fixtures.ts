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
