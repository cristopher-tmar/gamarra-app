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
  provideRouter,
} from '@angular/router';

import { environment } from '@environments/environment';
import {
  testProduct,
  testProducts,
  testSummary,
} from '@features/seller/testing/analytics-fixtures';

import { SellerHomePage } from './seller-home.page';

const base =
  `${environment.apiUrl}/vendedor/analitica`;

describe('SellerHomePage', () => {
  let fixture: ComponentFixture<SellerHomePage>;
  let http: HttpTestingController;

  const text = (): string =>
    (fixture.nativeElement as HTMLElement).textContent ?? '';

  beforeEach(async () => {
    localStorage.clear();

    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
      ],
    });

    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(SellerHomePage);
    await fixture.whenStable();
  });

  afterEach(() => {
    fixture.componentInstance.ngOnDestroy();
    http.verify();
  });

  it('pide el resumen de 30 días y el top 5 por interacciones', () => {
    fixture.componentInstance.ionViewWillEnter();

    const summary = http.expectOne((req) => req.url === `${base}/resumen`);
    expect(summary.request.params.get('dias')).toBe('30');

    const products = http.expectOne((req) => req.url === `${base}/productos`);
    expect(products.request.params.get('limit')).toBe('5');
    expect(products.request.params.get('orden')).toBe('interacciones');
    expect(products.request.params.get('direccion')).toBe('desc');

    summary.flush(testSummary());
    products.flush(testProducts([]));
  });

  it('muestra solo cifras del API y ninguna de la antigua demostración', async () => {
    fixture.componentInstance.ionViewWillEnter();
    http.expectOne((req) => req.url === `${base}/resumen`).flush(testSummary());
    http.expectOne((req) => req.url === `${base}/productos`).flush(
      testProducts([
        testProduct(4, { nombre: 'Polo con interés', vistas: 6, contactos: 2, interacciones: 9 }),
        testProduct(5, { nombre: 'Polo sin eventos' }),
      ]),
    );
    await fixture.whenStable();

    const content = text();

    expect(content).toContain('Productos activos');
    expect(content).toContain('9 productos registrados');
    expect(content).toContain('+50 % frente a los 30 días anteriores');
    expect(content).toContain('Sin base comparable');
    expect(content).toContain('Polo con interés');
    // El ranking solo incluye productos con interacciones.
    expect(content).not.toContain('Polo sin eventos');
    expect(content).not.toMatch(/\b418\b|\b56\b|\+24 ?%|Demanda creciente en Polos/);
  });

  it('sin interacciones muestra el estado vacío y no un ranking inventado', async () => {
    fixture.componentInstance.ionViewWillEnter();
    http.expectOne((req) => req.url === `${base}/resumen`).flush(testSummary());
    http.expectOne((req) => req.url === `${base}/productos`).flush(
      testProducts([testProduct(1)]),
    );
    await fixture.whenStable();

    expect(text()).toContain('Aún sin interacciones');
  });

  it('muestra el error del resumen con opción de reintentar', async () => {
    fixture.componentInstance.ionViewWillEnter();
    http.expectOne((req) => req.url === `${base}/resumen`).flush(
      { mensaje: 'Sin conexión con la base' },
      { status: 500, statusText: 'Error' },
    );
    http.expectOne((req) => req.url === `${base}/productos`).flush(testProducts([]));
    await fixture.whenStable();

    expect(text()).toContain('No pudimos cargar el resumen');
    expect(text()).toContain('Intentar nuevamente');
  });
});
