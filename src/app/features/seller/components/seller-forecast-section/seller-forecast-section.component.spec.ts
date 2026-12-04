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
  testForecasts,
  testInsufficientForecast,
  testProductForecast,
  testRecommendation,
  testRecommendations,
} from '@features/seller/testing/analytics-fixtures';

import { SellerForecastSectionComponent } from './seller-forecast-section.component';

const base =
  `${environment.apiUrl}/vendedor/analitica`;

describe('SellerForecastSectionComponent', () => {
  let fixture: ComponentFixture<SellerForecastSectionComponent>;
  let http: HttpTestingController;

  const text = (): string =>
    (fixture.nativeElement as HTMLElement).textContent ?? '';

  const forecastsRequest = (): TestRequest =>
    http.expectOne((req) => req.url === `${base}/predicciones`);

  const recommendationsRequest = (): TestRequest =>
    http.expectOne((req) => req.url === `${base}/recomendaciones`);

  beforeEach(async () => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
      ],
    });

    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(SellerForecastSectionComponent);
    await fixture.whenStable();
  });

  afterEach(() => {
    fixture.componentInstance.ngOnDestroy();
    http.verify();
  });

  it('pide 56 días de historial y 7 de horizonte, sin filtro, y muestra carga', async () => {
    const forecasts = forecastsRequest();
    const recommendations = recommendationsRequest();

    expect(forecasts.request.params.get('diasHistorico')).toBe('56');
    expect(forecasts.request.params.get('horizonte')).toBe('7');
    expect(forecasts.request.params.has('tendencia')).toBe(false);
    expect(recommendations.request.params.get('limit')).toBe('5');

    // Mientras carga: esqueleto y ninguna cifra inventada.
    expect(
      (fixture.nativeElement as HTMLElement).querySelector(
        '[aria-label="Calculando la proyección"]',
      ),
    ).not.toBeNull();
    expect(text()).not.toMatch(/\d+(\.\d+)? %/);

    forecasts.flush(testForecasts([]));
    recommendations.flush(testRecommendations([]));
  });

  it('distingue lo observado de lo estimado y explica los datos insuficientes', async () => {
    forecastsRequest().flush(
      testForecasts([
        testProductForecast(1, {
          historial: {
            ...testProductForecast(1).historial,
            eventosDePrueba: 12,
          },
        }),
        testInsufficientForecast(2),
      ]),
    );
    recommendationsRequest().flush(
      testRecommendations([testRecommendation(2)]),
    );
    await fixture.whenStable();

    const content = text();

    expect(content).toContain('Estimación');
    expect(content).toContain('Estimación para los próximos 7 días');
    expect(content).toContain('(observado)');
    expect(content).toContain('(estimado)');
    expect(content).toContain('34.5');
    expect(content).toContain('+15 % frente a los últimos 7 días');
    expect(content).toContain('Confianza media');
    expect(content).toContain('Sin pronóstico');
    expect(content).toContain('Hay 3 día(s) de historial');
    expect(content).toContain('Datos de prueba');
    expect(content).toContain('Considerar reposición');
    expect(content).toContain('Prioridad alta');
    expect(content).toContain('No se registran ventas.');
    expect(content).not.toMatch(/NaN|Infinity|undefined/);
  });

  it('avisa cuando ningún producto tiene historial suficiente y no inventa precisión', async () => {
    forecastsRequest().flush(
      testForecasts([testInsufficientForecast(1)], {
        disponible: false,
        motivo: 'Ningún producto tiene 28 días de historial.',
        productosEvaluados: 0,
        modelo: null,
        lineaBase: null,
      }),
    );
    recommendationsRequest().flush(testRecommendations([]));
    await fixture.whenStable();

    expect(text()).toContain('Ningún producto tiene historial suficiente todavía');
    expect(text()).toContain('Precisión aún no medible');
    expect(text()).toContain('Sin recomendaciones por ahora');
  });

  it('sin productos muestra el estado vacío', async () => {
    forecastsRequest().flush(testForecasts([]));
    recommendationsRequest().flush(testRecommendations([]));
    await fixture.whenStable();

    expect(text()).toContain('Aún no tienes productos');
  });

  it('filtrar por tendencia consulta al API y vuelve a la página 1', async () => {
    forecastsRequest().flush(testForecasts([testProductForecast(1)]));
    recommendationsRequest().flush(testRecommendations([]));
    await fixture.whenStable();

    fixture.componentInstance.selectTrend('DECRECIENTE');
    const filtered = forecastsRequest();

    expect(filtered.request.params.get('tendencia')).toBe('DECRECIENTE');
    expect(filtered.request.params.get('page')).toBe('1');
    // El resumen siempre cuenta todos los productos, aunque se filtre.
    const empty = testForecasts([]);
    filtered.flush({ ...empty, resumen: { ...empty.resumen, productos: 1 } });
    await fixture.whenStable();

    expect(text()).toContain('Sin productos en este grupo');
  });

  it('error con reintento en cada parte', async () => {
    forecastsRequest().flush(
      { mensaje: 'Error al calcular' },
      { status: 500, statusText: 'Error' },
    );
    recommendationsRequest().flush(
      { mensaje: 'Error de recomendaciones' },
      { status: 500, statusText: 'Error' },
    );
    await fixture.whenStable();

    expect(text()).toContain('No pudimos calcular la proyección');
    expect(text()).toContain('Error al calcular');

    fixture.componentInstance.loadForecasts();
    forecastsRequest().flush(testForecasts([testProductForecast(1)]));
    await fixture.whenStable();

    expect(text()).toContain('No pudimos cargar las recomendaciones');
  });
});
