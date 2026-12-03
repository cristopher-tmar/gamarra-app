import {
  ChangeDetectorRef,
} from '@angular/core';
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

    const catalogService = {
      getCatalog: (query: CatalogQuery) => {
        const response =
          new Subject<CatalogResponse>();

        requests.push({ query, response });

        return response.asObservable();
      },
    };

    catalogPage = new CatalogPage(
      catalogService as unknown as CatalogService,
      {} as FavoritesService,
      {} as AuthService,
      {} as Router,
      {
        markForCheck: () => undefined,
      } as ChangeDetectorRef,
      {
        register: () => undefined,
      } as unknown as BehaviorEventsService,
    );

    catalogPage.loadProducts();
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
