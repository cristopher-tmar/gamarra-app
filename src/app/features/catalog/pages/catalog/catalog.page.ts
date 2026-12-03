import {
  ChangeDetectorRef,
  Component,
  inject,
  OnDestroy,
  OnInit,
} from '@angular/core';
import {
  Router,
} from '@angular/router';
import {
  finalize,
  Subscription,
} from 'rxjs';
import {
  InfiniteScrollCustomEvent,
  IonContent,
  IonInfiniteScroll,
  IonInfiniteScrollContent,
} from '@ionic/angular';
import {
  addIcons,
} from 'ionicons';
import {
  cameraOutline,
  shirtOutline,
} from 'ionicons/icons';

import {
  CatalogProduct,
  CatalogQuery,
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
  FavoritesService,
} from '@features/favorites/services/favorites';
import {
  UiChipComponent,
} from '@shared/components/ui-chip/ui-chip.component';
import {
  UiCoachmarkComponent,
} from '@shared/components/ui-coachmark/ui-coachmark.component';
import {
  UiEmptyStateComponent,
} from '@shared/components/ui-empty-state/ui-empty-state.component';
import {
  UiErrorStateComponent,
} from '@shared/components/ui-error-state/ui-error-state.component';
import {
  UiProductCardComponent,
} from '@shared/components/ui-product-card/ui-product-card.component';
import {
  UiSearchBarComponent,
} from '@shared/components/ui-search-bar/ui-search-bar.component';
import {
  UiSectionHeaderComponent,
} from '@shared/components/ui-section-header/ui-section-header.component';
import {
  UiSkeletonComponent,
} from '@shared/components/ui-skeleton/ui-skeleton.component';
import {
  BehaviorEventType,
} from '@features/behavior-events/models/behavior-event.models';
import {
  BehaviorEventsService,
} from '@features/behavior-events/services/behavior-events';

/** Productos solicitados por página. */
export const CATALOG_PAGE_SIZE = 12;

@Component({
  selector: 'app-catalog',
  templateUrl: './catalog.page.html',
  styleUrls: ['./catalog.page.scss'],
  imports: [
    IonContent,
    IonInfiniteScroll,
    IonInfiniteScrollContent,
    UiChipComponent,
    UiCoachmarkComponent,
    UiEmptyStateComponent,
    UiErrorStateComponent,
    UiProductCardComponent,
    UiSearchBarComponent,
    UiSectionHeaderComponent,
    UiSkeletonComponent,
  ],
})
export class CatalogPage
  implements OnInit, OnDestroy {
  products: CatalogProduct[] = [];

  loading = true;
  hasError = false;

  /** Estado del scroll infinito. */
  loadingMore = false;
  loadMoreError = false;
  hasNextPage = false;

  private currentPage = 0;
  private queryVersion = 0;

  /** Total de resultados de la consulta activa. */
  private totalResults = 0;
  private pageSubscription?: Subscription;

  private readonly catalogInvalidation =
    inject(CatalogInvalidationService);

  /**
   * Versión de datos que muestra la lista y la
   * que se está pidiendo. Solo se da por
   * actualizada al recibir bien la página 1.
   */
  private loadedDataVersion = -1;
  private requestedDataVersion = -1;

  /**
   * Filtros con los que se cargó la primera
   * página; las siguientes usan los mismos
   * aunque el usuario siga escribiendo.
   */
  private activeQuery: Pick<
    CatalogQuery,
    'buscar' | 'categoria'
  > = {};

  searchTerm = '';
  selectedCategory?: string;

  readonly categories = [
    'Todos',
    'Polos',
    'Casacas',
    'Pantalones',
  ];

  showVisualSearchTutorial =
    localStorage.getItem(
      'visual-search-tutorial-seen',
    ) !== 'true';

  constructor(
    private readonly catalogService:
      CatalogService,
    private readonly favoritesService:
      FavoritesService,
    private readonly authService:
      AuthService,
    private readonly router:
      Router,
    private readonly changeDetectorRef:
      ChangeDetectorRef,
    private readonly behaviorEventsService:
      BehaviorEventsService,
  ) {
    addIcons({
      cameraOutline,
      shirtOutline,
    });
  }

  ngOnInit(): void {
    this.loadProducts();
    this.loadFavorites();
  }

  ngOnDestroy(): void {
    this.pageSubscription?.unsubscribe();
  }

  ionViewWillEnter(): void {
    this.showVisualSearchTutorial =
      localStorage.getItem(
        'visual-search-tutorial-seen',
      ) !== 'true';

    this.loadFavorites();

    // Ionic conserva esta página al ir al modo
    // vendedor; al volver se recarga si algún
    // producto cambió mientras tanto.
    this.refreshIfStale();

    this.changeDetectorRef
      .markForCheck();
  }

  /**
   * Recarga desde la página 1 si hubo cambios de
   * productos que la lista aún no refleja.
   */
  refreshIfStale(): void {
    const current =
      this.catalogInvalidation.version();

    const alreadyRequested =
      this.loading &&
      this.requestedDataVersion === current;

    if (
      current !== this.loadedDataVersion &&
      !alreadyRequested
    ) {
      this.loadProducts();
    }
  }

  /**
   * Reinicia la paginación con los filtros
   * actuales y carga la primera página,
   * reemplazando la lista anterior.
   */
  loadProducts(): void {
    // Invalida la consulta anterior: si su
    // respuesta llega tarde, se descarta.
    this.queryVersion++;
    this.pageSubscription?.unsubscribe();

    this.requestedDataVersion =
      this.catalogInvalidation.version();

    this.activeQuery = {
      buscar:
        this.searchTerm.trim() ||
        undefined,
      categoria:
        this.selectedCategory ||
        undefined,
    };

    this.products = [];
    this.currentPage = 0;
    this.hasNextPage = false;
    this.loadingMore = false;
    this.loadMoreError = false;
    this.loading = true;
    this.hasError = false;

    this.fetchPage(1);
  }

  /** Solicita la siguiente página (scroll infinito). */
  loadMoreProducts(
    event?: InfiniteScrollCustomEvent,
  ): void {
    if (
      this.loading ||
      this.loadingMore ||
      this.loadMoreError ||
      !this.hasNextPage
    ) {
      void event?.target.complete();
      return;
    }

    // Si los productos cambiaron, la página
    // siguiente vendría con otro orden: se
    // recarga desde el inicio en vez de mezclar.
    if (
      this.catalogInvalidation.version() !==
      this.loadedDataVersion
    ) {
      void event?.target.complete();
      this.loadProducts();
      return;
    }

    this.loadingMore = true;

    this.fetchPage(
      this.currentPage + 1,
      event,
    );
  }

  retryLoadMore(): void {
    this.loadMoreError = false;
    this.loadMoreProducts();
  }

  private fetchPage(
    page: number,
    event?: InfiniteScrollCustomEvent,
  ): void {
    const version = this.queryVersion;
    const dataVersion = this.requestedDataVersion;

    this.pageSubscription = this.catalogService
      .getCatalog({
        ...this.activeQuery,
        pagina: page,
        limite: CATALOG_PAGE_SIZE,
      })
      .pipe(
        finalize(() => {
          void event?.target.complete();

          if (version !== this.queryVersion) {
            return;
          }

          this.loading = false;
          this.loadingMore = false;

          this.changeDetectorRef
            .markForCheck();
        }),
      )
      .subscribe({
        next: (response) => {
          if (version !== this.queryVersion) {
            return;
          }

          // Agrega sin duplicar: si el orden cambió
          // entre páginas, un producto ya mostrado
          // podría volver a llegar.
          const loadedIds = new Set(
            this.products.map(
              (product) => product.id,
            ),
          );

          this.products = [
            ...this.products,
            ...response.productos.filter(
              (product) =>
                !loadedIds.has(product.id),
            ),
          ];

          this.currentPage = response.pagina;
          this.hasNextPage =
            response.tienePaginaSiguiente;

          // La marca se limpia solo con datos
          // nuevos recibidos correctamente.
          if (page === 1) {
            this.loadedDataVersion = dataVersion;
            this.totalResults = response.total;
          }
        },
        error: () => {
          if (version !== this.queryVersion) {
            return;
          }

          if (page === 1) {
            this.products = [];
            this.hasError = true;
          } else {
            // Se conservan los productos ya
            // cargados y se permite reintentar.
            this.loadMoreError = true;
          }
        },
      });
  }

  searchProducts(
    value: string,
  ): void {
    this.searchTerm = value;

    const searchTerm =
      value.trim();

    if (searchTerm) {
      this.behaviorEventsService.register({
        tipo:
          BehaviorEventType
            .BUSQUEDA_TEXTO,
        terminoBusqueda:
          searchTerm,
        metadata: {
          origen: 'catalogo',
          categoria:
            this.selectedCategory ??
            null,
        },
      });
    }

    this.loadProducts();
  }

  selectCategory(
    category: string,
  ): void {
    this.selectedCategory =
      category === 'Todos'
        ? undefined
        : category;

    this.loadProducts();
  }

  openProduct(
    productId: number,
  ): void {
    // Se calcula antes de navegar: la lista puede
    // cambiar después.
    const selection =
      this.getSearchSelection(productId);

    void this.router
      .navigate([
        '/catalogo',
        productId,
      ])
      .then((navigated) => {
        if (navigated && selection) {
          this.registerSearchSelection(
            productId,
            selection,
          );
        }
      });
  }

  /**
   * Posición del producto si se eligió entre los
   * resultados de la búsqueda de texto activa;
   * `null` si no hay búsqueda o no es un resultado.
   */
  private getSearchSelection(
    productId: number,
  ): { term: string; position: number } | null {
    const term = this.activeQuery.buscar;

    if (!term) {
      return null;
    }

    const index = this.products.findIndex(
      (product) => product.id === productId,
    );

    return index < 0
      ? null
      : {
        term,
        position: index + 1,
      };
  }

  private registerSearchSelection(
    productId: number,
    selection: { term: string; position: number },
  ): void {
    this.behaviorEventsService.register({
      tipo:
        BehaviorEventType
          .RESULTADO_SELECCIONADO,
      productoId: productId,
      terminoBusqueda: selection.term,
      metadata: {
        origen: 'BUSQUEDA_TEXTO',
        posicionResultado: selection.position,
        totalResultados: this.totalResults,
        categoria:
          this.activeQuery.categoria ?? null,
      },
    });
  }

  openVisualSearch(): void {
    void this.router.navigate([
      '/busqueda-visual',
    ]);
  }

  dismissVisualSearchTutorial(): void {
    this.showVisualSearchTutorial = false;

    localStorage.setItem(
      'visual-search-tutorial-seen',
      'true',
    );
  }

  isFavorite(
    productId: number,
  ): boolean {
    return this.favoritesService
      .isFavorite(productId);
  }

  toggleFavorite(
    product: CatalogProduct,
  ): void {
    if (
      !this.authService
        .isAuthenticated()
    ) {
      void this.router.navigate(
        ['/login'],
        {
          queryParams: {
            returnUrl: '/catalogo',
          },
        },
      );

      return;
    }

    this.favoritesService
      .toggle(product);
  }

  private loadFavorites(): void {
    if (
      !this.authService
        .isAuthenticated()
    ) {
      this.favoritesService.clear();
      return;
    }

    this.favoritesService.load();
  }
}