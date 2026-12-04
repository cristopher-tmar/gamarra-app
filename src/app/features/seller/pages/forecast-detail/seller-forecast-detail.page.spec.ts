import {
  provideHttpClient,
} from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import {
  ComponentFixture,
  TestBed,
} from '@angular/core/testing';
import {
  ActivatedRoute,
  convertToParamMap,
  provideRouter,
} from '@angular/router';

import { environment } from '@environments/environment';
import {
  testForecastDetail,
  testInsufficientForecast,
  testProductForecast,
} from '@features/seller/testing/analytics-fixtures';

import { SellerForecastDetailPage } from './seller-forecast-detail.page';

const base =
  `${environment.apiUrl}/vendedor/analitica`;

describe('SellerForecastDetailPage', () => {
  let fixture: ComponentFixture<SellerForecastDetailPage>;
  let http: HttpTestingController;

  const text = (): string =>
    (fixture.nativeElement as HTMLElement).textContent ?? '';

  async function render(productoId: string) {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        {
          provide: ActivatedRoute,
          useValue: {
            snapshot: {
              paramMap: convertToParamMap({ productoId }),
            },
          },
        },
      ],
    });

    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(SellerForecastDetailPage);
    await fixture.whenStable();
    fixture.componentInstance.ionViewWillEnter();
  }

  afterEach(() => {
    fixture.componentInstance.ngOnDestroy();
    http.verify();
  });

  it('muestra lo observado y la estimación por separado, con su explicación', async () => {
    await render('5');
    const request = http.expectOne(`${base}/predicciones/5?diasHistorico=56&horizonte=7`);

    request.flush(
      testForecastDetail(
        testProductForecast(5, {
          riesgoStock: {
            tipo: 'INTERES_ALTO_STOCK_BAJO',
            nivel: 'ALTO',
            descripcion: 'Interés alto esperado y solo 3 unidad(es) en stock.',
            limitacion: 'No se registran ventas.',
          },
          recomendaciones: [
            {
              tipo: 'CONSIDERAR_REPOSICION',
              titulo: 'Considerar reposición',
              prioridad: 'ALTA',
              motivo: 'Interés alto esperado y solo 3 unidad(es) en stock.',
              evidencia: ['Stock actual: 3'],
              limitacion: 'No se registran ventas.',
              periodo: { desde: '2026-10-09', hasta: '2026-12-03', dias: 56 },
              horizonteDias: 7,
            },
          ],
        }),
      ),
    );
    await fixture.whenStable();

    const content = text();

    expect(content).toContain('Lo observado');
    expect(content).toContain('Histórico');
    expect(content).toContain('Estimación');
    expect(content).toContain('Próximos 7 días');
    expect(content).toContain('34.5');
    expect(content).toContain('Creciente');
    expect(content).toContain('Confianza media');
    expect(content).toContain('No es una probabilidad');
    expect(content).toContain('Interés alto y stock bajo');
    expect(content).toContain('Motivo:');
    expect(content).toContain('Evidencia:');
    expect(content).toContain('Limitación:');
    expect(content).toContain('Limitación de prueba.');
    expect(content).toContain('Interés estimado');
    expect(content).not.toMatch(/NaN|Infinity|undefined/);
  });

  it('datos insuficientes: explica el motivo y no dibuja estimación', async () => {
    await render('6');
    http
      .expectOne((req) => req.url === `${base}/predicciones/6`)
      .flush(testForecastDetail(testInsufficientForecast(6)));
    await fixture.whenStable();

    expect(text()).toContain('Datos insuficientes');
    expect(text()).toContain('Hay 3 día(s) de historial');
    expect(text()).not.toContain('Interés estimado');
  });

  it('producto ajeno o inexistente: muestra el error del API con reintento', async () => {
    await render('999');
    http
      .expectOne((req) => req.url === `${base}/predicciones/999`)
      .flush(
        { mensaje: 'Producto no encontrado' },
        { status: 404, statusText: 'Not Found' },
      );
    await fixture.whenStable();

    expect(text()).toContain('Producto no encontrado');
    expect(text()).toContain('Intentar nuevamente');
  });

  it('id no válido: no llama al API', async () => {
    await render('abc');
    http.expectNone(() => true);
    await fixture.whenStable();

    expect(text()).toContain('No pudimos cargar la proyección del producto');
  });
});
