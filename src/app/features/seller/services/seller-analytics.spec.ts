import {
  provideHttpClient,
} from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import {
  TestBed,
} from '@angular/core/testing';

import { environment } from '@environments/environment';

import { SellerAnalyticsService } from './seller-analytics';

const base =
  `${environment.apiUrl}/vendedor/analitica`;

describe('SellerAnalyticsService', () => {
  let service: SellerAnalyticsService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
      ],
    });

    service = TestBed.inject(SellerAnalyticsService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    http.verify();
  });

  it('pide el resumen con dias y sin identificar al vendedor en la URL', () => {
    service.getSummary(30).subscribe();

    const request = http.expectOne(
      (req) => req.url === `${base}/resumen`,
    );

    expect(request.request.method).toBe('GET');
    expect(request.request.params.keys()).toEqual(['dias']);
    expect(request.request.params.get('dias')).toBe('30');
    request.flush({});
  });

  it('pide la serie con dias y agrupacion', () => {
    service.getSeries(90, 'semana').subscribe();

    const request = http.expectOne(
      (req) => req.url === `${base}/serie`,
    );

    expect(request.request.params.get('dias')).toBe('90');
    expect(request.request.params.get('agrupacion')).toBe('semana');
    request.flush({});
  });

  it('envía al API la paginación y el orden de productos', () => {
    service.getProducts({
      dias: 7,
      page: 2,
      limit: 10,
      orden: 'contactos',
      direccion: 'asc',
    }).subscribe();

    const request = http.expectOne(
      (req) => req.url === `${base}/productos`,
    );

    expect(request.request.params.keys().sort()).toEqual([
      'dias',
      'direccion',
      'limit',
      'orden',
      'page',
    ]);
    expect(request.request.params.get('page')).toBe('2');
    expect(request.request.params.get('orden')).toBe('contactos');
    expect(request.request.params.get('direccion')).toBe('asc');
    request.flush({});
  });

  it('proyección: 56 días de historial, horizonte 7 y filtro opcional', () => {
    service.getForecasts({ page: 2, limit: 6, tendencia: null }).subscribe();
    service.getForecasts({ page: 1, limit: 6, tendencia: 'CRECIENTE' }).subscribe();

    const [sinFiltro, conFiltro] = http.match(
      (req) => req.url === `${base}/predicciones`,
    );

    expect(sinFiltro.request.params.get('diasHistorico')).toBe('56');
    expect(sinFiltro.request.params.get('horizonte')).toBe('7');
    expect(sinFiltro.request.params.get('page')).toBe('2');
    expect(sinFiltro.request.params.has('tendencia')).toBe(false);
    expect(conFiltro.request.params.get('tendencia')).toBe('CRECIENTE');
    sinFiltro.flush({});
    conFiltro.flush({});
  });

  it('detalle y recomendaciones del vendedor', () => {
    service.getProductForecast(15).subscribe();
    service.getRecommendations(5).subscribe();

    const detalle = http.expectOne(
      (req) => req.url === `${base}/predicciones/15`,
    );
    const recomendaciones = http.expectOne(
      (req) => req.url === `${base}/recomendaciones`,
    );

    expect(detalle.request.params.get('horizonte')).toBe('7');
    expect(recomendaciones.request.params.get('limit')).toBe('5');
    detalle.flush({});
    recomendaciones.flush({});
  });

  it('nunca llama al resumen global de administrador', () => {
    service.getSummary(7).subscribe();
    service.getSeries(7, 'dia').subscribe();

    http.expectNone(
      (req) => req.url.startsWith(`${environment.apiUrl}/predicciones`),
    );
    http.match(() => true).forEach(
      (request) => request.flush({}),
    );
  });
});
