import {
  ChangeDetectorRef,
} from '@angular/core';
import {
  TestBed,
} from '@angular/core/testing';
import {
  Router,
} from '@angular/router';
import {
  InfiniteScrollCustomEvent,
} from '@ionic/angular';
import {
  Subject,
} from 'rxjs';

import {
  CatalogProduct,
  CatalogQuery,
  CatalogResponse,
} from '@features/catalog/models/catalog.models';
import {
  CatalogService,
} from '@features/catalog/services/catalog';
import {
  CatalogInvalidationService,
} from '@features/catalog/services/catalog-invalidation';
import {
  AuthService,
} from '@features/auth/services/auth';
import {
  BehaviorEventsService,
} from '@features/behavior-events/services/behavior-events';
import {
  FavoritesService,
} from '@features/favorites/services/favorites';

import {
  CATALOG_PAGE_SIZE,
  CatalogPage,
} from './catalog.page';

interface PendingRequest {
  query: CatalogQuery;
  response: Subject<CatalogResponse>;
}

function product(id: number): CatalogProduct {
  return {
    id,
    nombre: `Producto ${id}`,
  } as CatalogProduct;
}

function page(
  pagina: number,
  ids: number[],
  tienePaginaSiguiente: boolean,
): CatalogResponse {
  return {
    pagina,
    limite: CATALOG_PAGE_SIZE,
    total: 0,
    totalPaginas: 0,
    tienePaginaAnterior: pagina > 1,
    tienePaginaSiguiente,
    filtros: {
      buscar: null,
      categoria: null,
      tiendaId: null,
    },
    productos: ids.map(product),
  };
}

describe('CatalogPage (scroll infinito)', () => {
  let requests: PendingRequest[];
  let catalogPage: CatalogPage;
  let invalidation: CatalogInvalidationService;
  let navigate: ReturnType<typeof vi.fn>;
  let register: ReturnType<typeof vi.fn>;

  const selections = () =>
    register.mock.calls
      .map(([event]) => event)
      .filter(
        (event) =>
          event.tipo === 'RESULTADO_SELECCIONADO',
      );

  describe('selección de resultados de búsqueda por texto', () => {
    it('registra término, posición y producto tras navegar', async () => {
      catalogPage.searchProducts('polo');
      respond(1, { ...page(1, [7, 8, 9], false), total: 3 });

      catalogPage.openProduct(8);
      await Promise.resolve();

      expect(navigate).toHaveBeenCalledWith(['/catalogo', 8]);
      expect(selections()).toEqual([
        {
          tipo: 'RESULTADO_SELECCIONADO',
          productoId: 8,
          terminoBusqueda: 'polo',
          metadata: {
            origen: 'BUSQUEDA_TEXTO',
            posicionResultado: 2,
            totalResultados: 3,
            categoria: null,
          },
        },
      ]);
      // La búsqueda se registró por separado.
      expect(register.mock.calls[0][0]).toMatchObject({
        tipo: 'BUSQUEDA_TEXTO',
        terminoBusqueda: 'polo',
      });
    });

    it('no registra selección al abrir un producto sin búsqueda', async () => {
      respond(0, page(1, [1, 2], false));

      catalogPage.openProduct(2);
      await Promise.resolve();

      expect(navigate).toHaveBeenCalled();
      expect(selections()).toEqual([]);
    });

    it('no registra selección si el producto no está en los resultados actuales', async () => {
      catalogPage.searchProducts('polo');
      respond(1, page(1, [7, 8], false));

      catalogPage.openProduct(99);
      await Promise.resolve();

      expect(selections()).toEqual([]);
    });

    it('no registra selección si la navegación falla', async () => {
      catalogPage.searchProducts('polo');
      respond(1, page(1, [7], false));
      navigate.mockResolvedValueOnce(false);

      catalogPage.openProduct(7);
      await Promise.resolve();

      expect(selections()).toEqual([]);
    });
  });

  function respond(
    index: number,
    response: CatalogResponse,
  ): void {
    requests[index].response.next(response);
    requests[index].response.complete();
  }

  function fail(index: number): void {
    requests[index].response.error(
      new Error('fallo'),
    );
  }

  function ids(): number[] {
    return catalogPage.products.map(
      (item) => item.id,
    );
  }

  beforeEach(() => {
    requests = [];
    navigate = vi.fn().mockResolvedValue(true);
    register = vi.fn();

    const catalogService = {
      getCatalog: (query: CatalogQuery) => {
        const response =
          new Subject<CatalogResponse>();

        requests.push({ query, response });

        return response.asObservable();
      },
    };

    invalidation = new CatalogInvalidationService();

    TestBed.configureTestingModule({
      providers: [
        {
          provide: CatalogInvalidationService,
          useValue: invalidation,
        },
      ],
    });

    catalogPage = TestBed.runInInjectionContext(
      () =>
        new CatalogPage(
          catalogService as unknown as CatalogService,
          {
            clear: () => undefined,
          } as unknown as FavoritesService,
          {
            isAuthenticated: () => false,
          } as unknown as AuthService,
          {
            navigate,
          } as unknown as Router,
          {
            markForCheck: () => undefined,
          } as ChangeDetectorRef,
          {
            register,
          } as unknown as BehaviorEventsService,
        ),
    );

    catalogPage.loadProducts();
  });

  describe('invalidación al volver al catálogo', () => {
    it('no vuelve a pedir el catálogo si nada cambió', () => {
      respond(0, page(1, [1, 2], true));

      catalogPage.ionViewWillEnter();

      expect(requests).toHaveLength(1);
    });

    it('recarga desde la página 1 y reemplaza la lista si un producto cambió', () => {
      respond(0, page(1, [1, 2], true));
      catalogPage.loadMoreProducts();
      respond(1, page(2, [3, 4], true));

      invalidation.invalidate();
      catalogPage.ionViewWillEnter();

      expect(requests[2].query.pagina).toBe(1);
      respond(2, page(1, [4, 1], true));
      expect(ids()).toEqual([4, 1]);

      // Ya actualizado: no se repite al volver.
      catalogPage.ionViewWillEnter();
      expect(requests).toHaveLength(3);

      // El scroll infinito continúa desde la página 2.
      catalogPage.loadMoreProducts();
      expect(requests[3].query.pagina).toBe(2);
    });

    it('mantiene la marca si la recarga falla y reintenta al volver', () => {
      respond(0, page(1, [1], true));

      invalidation.invalidate();
      catalogPage.ionViewWillEnter();
      fail(1);

      catalogPage.ionViewWillEnter();
      expect(requests).toHaveLength(3);
      expect(requests[2].query.pagina).toBe(1);
    });

    it('no duplica la recarga si ya se está pidiendo la versión actual', () => {
      invalidation.invalidate();
      catalogPage.loadProducts();
      catalogPage.ionViewWillEnter();

      expect(requests).toHaveLength(2);
    });

    it('si los datos cambiaron, el scroll recarga desde la página 1 en vez de mezclar órdenes', () => {
      respond(0, page(1, [1, 2], true));

      invalidation.invalidate();
      catalogPage.loadMoreProducts();

      expect(requests[1].query.pagina).toBe(1);
    });
  });

  it('carga la primera página y agrega las siguientes sin duplicar', () => {
    expect(requests[0].query).toMatchObject({
      pagina: 1,
      limite: CATALOG_PAGE_SIZE,
    });

    respond(0, page(1, [1, 2, 3], true));
    expect(catalogPage.loading).toBe(false);

    catalogPage.loadMoreProducts();
    expect(requests[1].query.pagina).toBe(2);

    respond(1, page(2, [3, 4, 5], true));
    expect(ids()).toEqual([1, 2, 3, 4, 5]);
  });

  it('no lanza solicitudes simultáneas ni continúa al terminar', () => {
    respond(0, page(1, [1], true));

    catalogPage.loadMoreProducts();
    catalogPage.loadMoreProducts();
    expect(requests).toHaveLength(2);

    respond(1, page(2, [2], false));
    expect(catalogPage.hasNextPage).toBe(false);

    const complete = vi.fn();
    catalogPage.loadMoreProducts({
      target: { complete },
    } as unknown as InfiniteScrollCustomEvent);

    expect(requests).toHaveLength(2);
    expect(complete).toHaveBeenCalled();
  });

  it('reinicia la paginación al cambiar filtros y descarta respuestas anteriores', () => {
    respond(0, page(1, [1, 2], true));
    catalogPage.loadMoreProducts();

    catalogPage.selectCategory('Polos');

    expect(requests[2].query).toMatchObject({
      pagina: 1,
      categoria: 'Polos',
    });
    expect(catalogPage.products).toEqual([]);

    // Llega tarde la página 2 de la búsqueda anterior.
    respond(1, page(2, [3, 4], true));
    expect(catalogPage.products).toEqual([]);
    expect(catalogPage.loading).toBe(true);

    respond(2, page(1, [10], true));
    expect(ids()).toEqual([10]);

    catalogPage.loadMoreProducts();
    expect(requests[3].query).toMatchObject({
      pagina: 2,
      categoria: 'Polos',
    });
  });

  it('usa los filtros aplicados aunque el usuario siga escribiendo', () => {
    catalogPage.searchProducts('polo');
    respond(1, page(1, [1], true));

    catalogPage.searchTerm = 'casaca';
    catalogPage.loadMoreProducts();

    expect(requests[2].query.buscar).toBe('polo');
  });

  it('conserva los productos si falla una página posterior y permite reintentar', () => {
    respond(0, page(1, [1, 2], true));

    catalogPage.loadMoreProducts();
    fail(1);

    expect(ids()).toEqual([1, 2]);
    expect(catalogPage.loadMoreError).toBe(true);
    expect(catalogPage.hasError).toBe(false);

    catalogPage.loadMoreProducts();
    expect(requests).toHaveLength(2);

    catalogPage.retryLoadMore();
    expect(requests[2].query.pagina).toBe(2);

    respond(2, page(2, [3], false));
    expect(ids()).toEqual([1, 2, 3]);
    expect(catalogPage.loadMoreError).toBe(false);
  });

  it('muestra el error general si falla la primera página', () => {
    fail(0);

    expect(catalogPage.hasError).toBe(true);
    expect(catalogPage.loading).toBe(false);
  });
});
