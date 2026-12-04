import {
  provideHttpClient,
} from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
  TestRequest,
} from '@angular/common/http/testing';
import {
  ComponentFixture,
  TestBed,
} from '@angular/core/testing';
import {
  provideRouter,
} from '@angular/router';

import { environment } from '@environments/environment';
import {
  testPoint,
  testProduct,
  testProducts,
  testSeries,
  testForecasts,
  testProductForecast,
  testRecommendations,
  testSummary,
} from '@features/seller/testing/analytics-fixtures';

import {
  buildSummaryCards,
  groupingForDays,
  SellerDashboardPage,
} from './seller-dashboard.page';

const base =
  `${environment.apiUrl}/vendedor/analitica`;

describe('SellerDashboardPage', () => {
  let fixture: ComponentFixture<SellerDashboardPage>;
  let page: SellerDashboardPage;
  let http: HttpTestingController;

  const text = (): string =>
    (fixture.nativeElement as HTMLElement).textContent ?? '';

  function pending(
    endpoint: 'resumen' | 'serie' | 'productos',
  ): TestRequest {
    return http.expectOne(
      (req) => req.url === `${base}/${endpoint}`,
    );
  }

  /** Responde la proyección (sección propia del dashboard). */
  function flushForecast(): void {
    http.match((req) => req.url === `${base}/predicciones`).forEach(
      (request) => request.flush(testForecasts([testProductForecast(1)])),
    );
    http.match((req) => req.url === `${base}/recomendaciones`).forEach(
      (request) => request.flush(testRecommendations([])),
    );
  }

  /** Responde todo lo pendiente con una respuesta válida según el endpoint. */
  function flushPending(): void {
    flushForecast();
    http.match(() => true).forEach((request) => {
      const url = request.request.url;

      request.flush(
        url.endsWith('/resumen')
          ? testSummary()
          : url.endsWith('/serie')
            ? testSeries([])
            : testProducts([]),
      );
    });
  }

  async function flushAll(): Promise<void> {
    pending('resumen').flush(testSummary());
    pending('serie').flush(
      testSeries([testPoint('2026-12-03', 2), testPoint('2026-12-04', 0)]),
    );
    pending('productos').flush(
      testProducts([
        testProduct(1, {
          vistas: 4,
          contactos: 1,
          interacciones: 5,
          tasaContacto: 25,
          imagenPrincipal: { id: 3, url: 'https://cdn.test/1.webp' },
        }),
        testProduct(2),
      ]),
    );
    await fixture.whenStable();
  }

  beforeEach(async () => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
      ],
    });

    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(SellerDashboardPage);
    page = fixture.componentInstance;
    await fixture.whenStable();
  });

  afterEach(() => {
    flushForecast();
    page.ngOnDestroy();
    http.verify();
  });

  it('muestra esqueletos mientras carga y no inventa cifras', async () => {
    page.ionViewWillEnter();
    await fixture.whenStable();

    const element = fixture.nativeElement as HTMLElement;

    expect(element.querySelectorAll('[aria-busy="true"]').length).toBeGreaterThanOrEqual(3);
    expect(text()).not.toMatch(/\d+(\.\d+)? %/);

    await flushAll();
  });

  it('renderiza tarjetas, variación, «Sin base comparable» y productos reales', async () => {
    page.ionViewWillEnter();
    await flushAll();

    const content = text();

    expect(content).toContain('Analítica histórica');
    expect(content).toContain('Del 5 nov al 4 dic');
    expect(content).toContain('Vistas');
    expect(content).toContain('+50 %');
    expect(content).toContain('Sin base comparable');
    expect(content).toContain('Productos registrados');
    expect(content).toContain('25 por cada 100 vistas');
    expect(content).toContain('Sin vistas');
    expect(content).not.toMatch(/NaN|Infinity|undefined/);

    const element = fixture.nativeElement as HTMLElement;

    expect(element.querySelectorAll('.seller-product').length).toBe(2);
    expect(element.querySelector('.seller-product img')?.getAttribute('src')).toBe(
      'https://cdn.test/1.webp',
    );
    expect(
      element.querySelector('[aria-label="Producto sin fotografía"]'),
    ).not.toBeNull();
  });

  it('al cambiar a 90 días recarga las tres secciones con agrupación semanal', async () => {
    page.ionViewWillEnter();
    await flushAll();

    page.selectPeriod(90);

    const resumen = pending('resumen');
    expect(resumen.request.params.get('dias')).toBe('90');
    const serie = pending('serie');
    expect(serie.request.params.get('dias')).toBe('90');
    expect(serie.request.params.get('agrupacion')).toBe('semana');
    const productos = pending('productos');
    expect(productos.request.params.get('dias')).toBe('90');
    expect(productos.request.params.get('page')).toBe('1');

    resumen.flush(testSummary());
    serie.flush(testSeries([]));
    productos.flush(testProducts([]));
  });

  it('cancela la solicitud obsoleta si el periodo cambia rápido', async () => {
    page.ionViewWillEnter();
    const stale = pending('resumen');
    pending('serie').flush(testSeries([]));
    pending('productos').flush(testProducts([]));

    page.selectPeriod(7);

    expect(stale.cancelled).toBe(true);
    flushPending();
  });

  it('no duplica llamadas si se entra dos veces mientras carga', () => {
    page.ionViewWillEnter();
    page.ionViewWillEnter();

    const summaries = http.match((req) => req.url === `${base}/resumen`);
    expect(summaries.length).toBe(1);
    summaries[0].flush(testSummary());
    flushPending();
  });

  it('vuelve a pedir los datos cada vez que se regresa a la pantalla', async () => {
    page.ionViewWillEnter();
    await flushAll();

    page.ionViewWillEnter();
    await flushAll();
  });

  it('muestra el error y reintenta solo la sección que falló', async () => {
    page.ionViewWillEnter();
    pending('resumen').flush(
      { mensaje: 'Servicio no disponible' },
      { status: 503, statusText: 'Service Unavailable' },
    );
    pending('serie').flush(testSeries([testPoint('2026-12-04', 0)]));
    pending('productos').flush(testProducts([]));
    await fixture.whenStable();

    expect(text()).toContain('No pudimos cargar el resumen');
    expect(text()).toContain('Servicio no disponible');
    expect(text()).toContain('Aún no tienes productos');

    page.loadSummary();
    pending('resumen').flush(testSummary());
    await fixture.whenStable();

    expect(text()).not.toContain('Servicio no disponible');
  });

  it('pagina y ordena en el API, no en el navegador', async () => {
    page.ionViewWillEnter();
    pending('resumen').flush(testSummary());
    pending('serie').flush(testSeries([]));
    pending('productos').flush(testProducts([testProduct(1)], 25));
    await fixture.whenStable();

    page.goToPage(2);
    const second = pending('productos');
    expect(second.request.params.get('page')).toBe('2');
    second.flush(testProducts([testProduct(11)], 25, 2));

    page.selectOrder('nombre');
    const byName = pending('productos');
    expect(byName.request.params.get('orden')).toBe('nombre');
    expect(byName.request.params.get('direccion')).toBe('asc');
    expect(byName.request.params.get('page')).toBe('1');
    byName.flush(testProducts([testProduct(1)], 25));

    page.goToPage(99);
    http.expectNone((req) => req.url === `${base}/productos`);
  });

  it('nunca llama al resumen global de administrador', async () => {
    page.ionViewWillEnter();
    // Las rutas del vendedor (/vendedor/analitica/predicciones) sí se usan;
    // el resumen global del administrador (/predicciones/resumen), nunca.
    http.expectNone((req) => req.url.startsWith(`${environment.apiUrl}/predicciones`));
    await flushAll();
  });

  it('la proyección se muestra separada y se vuelve a pedir al regresar', async () => {
    page.ionViewWillEnter();
    await flushAll();
    flushForecast();
    await fixture.whenStable();

    const element = fixture.nativeElement as HTMLElement;
    expect(element.textContent).toContain('Analítica histórica');
    expect(element.querySelector('app-seller-forecast-section')?.textContent).toContain(
      'Estimación para los próximos 7 días',
    );

    page.ionViewWillEnter();
    expect(http.match((req) => req.url === `${base}/predicciones`).length).toBe(1);
    await flushAll();
  });

  it('cambiar el periodo histórico no recalcula la proyección', async () => {
    page.ionViewWillEnter();
    await flushAll();
    flushForecast();

    page.selectPeriod(7);
    http.expectNone((req) => req.url === `${base}/predicciones`);
    flushPending();
  });

  it('groupingForDays: diario hasta 30 días, semanal en 90', () => {
    expect(groupingForDays(7)).toBe('dia');
    expect(groupingForDays(30)).toBe('dia');
    expect(groupingForDays(90)).toBe('semana');
  });

  it('las métricas de inventario no se comparan con el periodo anterior', () => {
    const cards = buildSummaryCards(testSummary());

    expect(cards).toHaveLength(8);
    expect(cards.find((card) => card.key === 'productosActivos')?.variation).toBeNull();
    expect(cards.find((card) => card.key === 'contactos')?.variation?.label).toBe(
      'Sin base comparable',
    );
  });
});
