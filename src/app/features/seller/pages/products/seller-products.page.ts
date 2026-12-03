import {
  ChangeDetectorRef,
  Component,
  inject,
} from '@angular/core';
import {
  FormsModule,
} from '@angular/forms';
import {
  ActivatedRoute,
  Router,
} from '@angular/router';
import {
  IonContent,
  IonIcon,
} from '@ionic/angular';
import {
  addIcons,
} from 'ionicons';
import {
  firstValueFrom,
} from 'rxjs';
import {
  addOutline,
  alertCircleOutline,
  checkmarkCircleOutline,
  cloudUploadOutline,
  createOutline,
  cubeOutline,
  ellipsisHorizontalOutline,
  searchOutline,
  trashOutline,
} from 'ionicons/icons';

import {
  getSellerProductStatus,
  SellerProduct,
  SellerProductStatus,
} from '@features/seller/models/seller-product.models';
import {
  getApiErrorMessage,
  SellerProductsService,
  toSellerProduct,
} from '@features/seller/services/seller-products';
import {
  UiConfirmService,
} from '@shared/services/ui-confirm';
import {
  UiToastService,
} from '@shared/services/ui-toast';

@Component({
  selector: 'app-seller-products',
  templateUrl:
    './seller-products.page.html',
  styleUrls: [
    './seller-products.page.scss',
  ],
  imports: [
    FormsModule,
    IonContent,
    IonIcon,
  ],
})
export class SellerProductsPage {
  searchTerm = '';
  selectedStatus = 'TODOS';

  readonly statusOptions = [
    {
      value: 'TODOS',
      label: 'Todos',
    },
    {
      value: 'ACTIVO',
      label: 'Activos',
    },
    {
      value: 'STOCK_BAJO',
      label: 'Stock bajo',
    },
    {
      value: 'AGOTADO',
      label: 'Agotados',
    },
  ];

  readonly getStatus =
    getSellerProductStatus;

  private readonly sellerProducts =
    inject(SellerProductsService);

  private readonly changeDetectorRef =
    inject(ChangeDetectorRef);

  constructor(
    private readonly router:
      Router,
    private readonly route:
      ActivatedRoute,
    private readonly uiConfirm:
      UiConfirmService,
    private readonly uiToast:
      UiToastService,
  ) {
    addIcons({
      addOutline,
      alertCircleOutline,
      checkmarkCircleOutline,
      cloudUploadOutline,
      createOutline,
      cubeOutline,
      ellipsisHorizontalOutline,
      searchOutline,
      trashOutline,
    });
  }

  ionViewWillEnter(): void {
    const status =
      this.route.snapshot.queryParamMap
        .get('estado');

    if (
      status &&
      this.statusOptions.some(
        (option) => option.value === status,
      )
    ) {
      this.selectedStatus = status;
    }

    void this.loadProducts();
  }

  /** Productos persistidos en el API. */
  products: SellerProduct[] = [];

  loading = false;
  loadError = false;

  /**
   * Siempre se recarga del API al entrar, para
   * reflejar lo guardado en el formulario o en
   * la carga masiva.
   */
  async loadProducts(): Promise<void> {
    this.loading = true;
    this.loadError = false;
    this.changeDetectorRef.markForCheck();

    try {
      const products = await firstValueFrom(
        this.sellerProducts.list(),
      );

      this.products = products.map(toSellerProduct);
    } catch (error) {
      this.loadError = true;

      void this.uiToast.error(
        getApiErrorMessage(
          error,
          'No pudimos cargar tus productos',
        ),
      );
    } finally {
      this.loading = false;
      this.changeDetectorRef.markForCheck();
    }
  }

  get filteredProducts():
    SellerProduct[] {
    const normalizedSearch =
      this.searchTerm
        .trim()
        .toLowerCase();

    return this.products.filter(
      (product) => {
        const matchesSearch =
          !normalizedSearch ||
          product.nombre
            .toLowerCase()
            .includes(
              normalizedSearch,
            ) ||
          product.codigo
            .toLowerCase()
            .includes(
              normalizedSearch,
            ) ||
          product.categoria
            .toLowerCase()
            .includes(
              normalizedSearch,
            );

        const matchesStatus =
          this.selectedStatus ===
            'TODOS' ||
          getSellerProductStatus(product) ===
            this.selectedStatus;

        return (
          matchesSearch &&
          matchesStatus
        );
      },
    );
  }

  get activeProducts(): number {
    return this.countByStatus('ACTIVO');
  }

  get lowStockProducts(): number {
    return this.countByStatus('STOCK_BAJO');
  }

  get outOfStockProducts(): number {
    return this.countByStatus('AGOTADO');
  }

  private countByStatus(
    status: SellerProductStatus,
  ): number {
    return this.products.filter(
      (product) =>
        getSellerProductStatus(product) === status,
    ).length;
  }

  statusLabel(
    status: SellerProductStatus,
  ): string {
    const labels:
      Record<
        SellerProductStatus,
        string
      > = {
        ACTIVO: 'Activo',
        STOCK_BAJO: 'Stock bajo',
        AGOTADO: 'Agotado',
        INACTIVO: 'Inactivo',
      };

    return labels[status];
  }

  createProduct(): void {
    void this.router.navigate([
      '/vendedor/productos/nuevo',
    ]);
  }

  openBulkUpload(): void {
    void this.router.navigate([
      '/vendedor/productos/carga-masiva',
    ]);
  }

  editProduct(
    productId: number,
  ): void {
    void this.router.navigate([
      '/vendedor/productos',
      productId,
      'editar',
    ]);
  }

  async deleteProduct(
    product: SellerProduct,
  ): Promise<void> {
    const confirmed =
      await this.uiConfirm.confirmDelete(
        `"${product.nombre}"`,
      );

    if (!confirmed) {
      return;
    }

    try {
      await firstValueFrom(
        this.sellerProducts.remove(product.id),
      );

      this.products = this.products.filter(
        (item) => item.id !== product.id,
      );

      void this.uiToast.success(
        'Producto eliminado correctamente',
      );
    } catch (error) {
      void this.uiToast.error(
        getApiErrorMessage(
          error,
          'No pudimos eliminar el producto',
        ),
      );
    } finally {
      this.changeDetectorRef.markForCheck();
    }
  }
}
