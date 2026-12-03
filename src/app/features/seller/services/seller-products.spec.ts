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
import {
  CatalogInvalidationService,
} from '@features/catalog/services/catalog-invalidation';
import {
  SellerApiProduct,
} from '@features/seller/models/seller-product-api.models';

import {
  SellerProductsService,
  toSellerProduct,
} from './seller-products';

const api = environment.apiUrl;

/** Espera a que el siguiente request quede pendiente. */
async function flushMicrotasks(): Promise<void> {
  await new Promise((resolve) => setTimeout(resolve));
}

describe('SellerProductsService', () => {
  let service: SellerProductsService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
      ],
    });

    service = TestBed.inject(SellerProductsService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    http.verify();
  });

  it('elimina las imágenes retiradas y luego sube cada archivo nuevo con el campo "archivo"', async () => {
    const files = [
      new File(['a'], 'a.png', { type: 'image/png' }),
      new File(['b'], 'b.png', { type: 'image/png' }),
    ];

    const sync = service.syncImages(7, [3], files);

    await flushMicrotasks();
    const del = http.expectOne(`${api}/producto-imagenes/3`);
    expect(del.request.method).toBe('DELETE');
    del.flush({});

    for (const file of files) {
      await flushMicrotasks();
      const upload = http.expectOne(`${api}/productos/7/imagenes`);
      expect(upload.request.method).toBe('POST');

      const body = upload.request.body as FormData;
      expect(body.get('archivo')).toBeInstanceOf(File);
      expect((body.get('archivo') as File).name).toBe(file.name);

      upload.flush({ imagenId: 1 });
    }

    await expect(sync).resolves.toEqual({
      deleteErrors: [],
      uploadErrors: [],
    });
  });

  it('continúa ante un error y devuelve el motivo real del API', async () => {
    const files = [
      new File(['a'], 'a.png', { type: 'image/png' }),
      new File(['b'], 'b.png', { type: 'image/png' }),
    ];

    const sync = service.syncImages(7, [], files);

    await flushMicrotasks();
    http
      .expectOne(`${api}/productos/7/imagenes`)
      .flush(
        {
          mensaje: 'Esta imagen ya se encuentra registrada en el producto',
        },
        { status: 409, statusText: 'Conflict' },
      );

    await flushMicrotasks();
    http
      .expectOne(`${api}/productos/7/imagenes`)
      .flush({ imagenId: 2 });

    const result = await sync;

    expect(result.uploadErrors).toHaveLength(1);
    expect(result.uploadErrors[0].file).toBe(files[0]);
    expect(result.uploadErrors[0].message).toBe(
      'Esta imagen ya se encuentra registrada en el producto',
    );
  });

  it('actualiza con PATCH /productos/:id y marca el catálogo como desactualizado', () => {
    const invalidation = TestBed.inject(
      CatalogInvalidationService,
    );
    const before = invalidation.version();

    service.update(5, { nombre: 'Polo' }).subscribe();

    const request = http.expectOne(`${api}/productos/5`);
    expect(request.request.method).toBe('PATCH');
    expect(request.request.body).toEqual({ nombre: 'Polo' });
    expect(invalidation.version()).toBe(before);

    request.flush({});
    expect(invalidation.version()).toBe(before + 1);
  });

  it('informa el progreso "imagen N de total"', async () => {
    const files = ['a', 'b', 'c'].map(
      (name) => new File([name], `${name}.png`, { type: 'image/png' }),
    );
    const progress: string[] = [];

    const sync = service.syncImages(
      7,
      [11],
      files,
      ({ action, current, total }) =>
        progress.push(`${action} ${current}/${total}`),
    );

    await flushMicrotasks();
    http.expectOne(`${api}/producto-imagenes/11`).flush({});

    for (let i = 0; i < files.length; i++) {
      await flushMicrotasks();
      http.expectOne(`${api}/productos/7/imagenes`).flush({});
    }

    await sync;

    expect(progress).toEqual([
      'delete 1/1',
      'upload 1/3',
      'upload 2/3',
      'upload 3/3',
    ]);
  });
});

describe('toSellerProduct', () => {
  it('usa la imagen principal del API y las métricas reales', () => {
    const product = toSellerProduct({
      id: 1,
      tiendaId: 1,
      codigo: 'POL-101',
      nombre: 'Polo oversize negro',
      categoria: 'Polos',
      descripcion: null,
      precio: '49.90',
      stock: 12,
      atributos: { tallas: ['S', 'M'], colores: ['Negro'] },
      estado: true,
      fechaCreacion: '2026-12-01',
      fechaModificacion: '2026-12-01',
      vistas: 7,
      contactos: 2,
      imagenes: [
        { id: 9, url: 'https://x/otra.png', principal: false, orden: 2 },
        { id: 8, url: 'https://x/principal.png', principal: true, orden: 1 },
      ],
    } as unknown as SellerApiProduct);

    expect(product).toMatchObject({
      id: 1,
      precio: 49.9,
      tallas: 'S, M',
      imageUrl: 'https://x/principal.png',
      views: 7,
      contacts: 2,
    });
  });
});
