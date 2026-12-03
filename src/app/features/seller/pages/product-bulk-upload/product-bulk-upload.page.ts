import {
  Component,
  computed,
  inject,
  OnInit,
  signal,
} from '@angular/core';
import {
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
  alertCircleOutline,
  arrowBackOutline,
  checkmarkCircleOutline,
  chevronDownOutline,
  cloudUploadOutline,
  documentTextOutline,
  downloadOutline,
  refreshOutline,
} from 'ionicons/icons';
import {
  firstValueFrom,
} from 'rxjs';

import {
  BulkProductError,
  SellerStore,
} from '@features/seller/models/seller-product-api.models';
import {
  SellerDemoStoreService,
} from '@features/seller/services/seller-demo-store';
import {
  getApiErrorMessage,
  SellerProductsService,
} from '@features/seller/services/seller-products';
import {
  UiToastService,
} from '@shared/services/ui-toast';

import {
  ALLOWED_BULK_EXTENSIONS,
  BULK_COLUMNS,
  BulkColumn,
  downloadBulkTemplate,
  MAX_BULK_FILE_SIZE_BYTES,
  MAX_BULK_ROWS,
  ParsedBulkRow,
  parseBulkRecords,
  readSpreadsheet,
  REQUIRED_BULK_COLUMNS,
  toBulkRequestItem,
} from './product-bulk-parser';

type BulkUploadStep =
  | 'select'
  | 'preview'
  | 'result';

interface BulkUploadResult {
  totalRecibidos: number;
  registrados: number;
  rechazados: number;
  errores: BulkProductError[];
}

@Component({
  selector: 'app-product-bulk-upload',
  templateUrl:
    './product-bulk-upload.page.html',
  styleUrls: [
    './product-bulk-upload.page.scss',
  ],
  imports: [
    IonContent,
    IonIcon,
  ],
})
export class ProductBulkUploadPage
  implements OnInit {
  private readonly router = inject(Router);

  private readonly sellerProducts =
    inject(SellerProductsService);

  private readonly demoStore =
    inject(SellerDemoStoreService);

  private readonly uiToast =
    inject(UiToastService);

  readonly columns = BULK_COLUMNS;
  readonly maxRows = MAX_BULK_ROWS;
  readonly acceptedFiles =
    ALLOWED_BULK_EXTENSIONS.join(',');

  readonly step =
    signal<BulkUploadStep>('select');

  readonly stores = signal<SellerStore[]>([]);
  readonly loadingStores = signal(false);
  readonly storesError = signal(false);

  readonly selectedStoreId =
    signal<number | null>(null);

  readonly fileName = signal<string | null>(null);
  readonly readingFile = signal(false);
  readonly uploading = signal(false);

  readonly rows = signal<ParsedBulkRow[]>([]);

  readonly result =
    signal<BulkUploadResult | null>(null);

  readonly validRows = computed(() =>
    this.rows().filter(
      (row) => row.errores.length === 0,
    ),
  );

  readonly invalidRows = computed(() =>
    this.rows().filter(
      (row) => row.errores.length > 0,
    ),
  );

  readonly selectedStore = computed(() =>
    this.stores().find(
      (store) =>
        store.id === this.selectedStoreId(),
    ),
  );

  constructor() {
    addIcons({
      alertCircleOutline,
      arrowBackOutline,
      checkmarkCircleOutline,
      chevronDownOutline,
      cloudUploadOutline,
      documentTextOutline,
      downloadOutline,
      refreshOutline,
    });
  }

  isRequiredColumn(column: BulkColumn): boolean {
    return REQUIRED_BULK_COLUMNS.includes(column);
  }

  ngOnInit(): void {
    void this.loadStores();
  }

  async loadStores(): Promise<void> {
    this.loadingStores.set(true);
    this.storesError.set(false);

    try {
      const stores = await firstValueFrom(
        this.sellerProducts.getMyStores(),
      );

      this.stores.set(stores);

      if (stores.length === 1) {
        this.selectedStoreId.set(stores[0].id);
      }
    } catch (error) {
      this.storesError.set(true);

      void this.uiToast.error(
        getApiErrorMessage(
          error,
          'No pudimos cargar tus tiendas',
        ),
      );
    } finally {
      this.loadingStores.set(false);
    }
  }

  selectStore(event: Event): void {
    const value = Number(
      (event.target as HTMLSelectElement).value,
    );

    this.selectedStoreId.set(
      Number.isInteger(value) && value > 0
        ? value
        : null,
    );
  }

  selectFile(input: HTMLInputElement): void {
    if (!this.selectedStoreId()) {
      void this.uiToast.warning(
        'Primero selecciona la tienda',
      );

      return;
    }

    input.click();
  }

  downloadTemplate(): void {
    downloadBulkTemplate();
  }

  async handleFileSelection(
    event: Event,
  ): Promise<void> {
    const input =
      event.target as HTMLInputElement;

    const file = input.files?.[0];

    input.value = '';

    if (!file) {
      return;
    }

    const extension = file.name
      .slice(file.name.lastIndexOf('.'))
      .toLowerCase();

    if (
      !ALLOWED_BULK_EXTENSIONS.includes(extension)
    ) {
      void this.uiToast.error(
        'Selecciona un archivo Excel (.xlsx) o CSV',
      );

      return;
    }

    if (file.size > MAX_BULK_FILE_SIZE_BYTES) {
      void this.uiToast.error(
        'El archivo supera el máximo de 5 MB',
      );

      return;
    }

    this.readingFile.set(true);

    try {
      const records = await readSpreadsheet(file);

      if (!records.length) {
        void this.uiToast.warning(
          'El archivo no contiene productos',
        );

        return;
      }

      if (records.length > MAX_BULK_ROWS) {
        void this.uiToast.error(
          `El archivo tiene ${records.length} filas. El máximo por carga es ${MAX_BULK_ROWS}.`,
        );

        return;
      }

      const parsed = parseBulkRecords(records);

      if (parsed.missingColumns.length) {
        void this.uiToast.error(
          `Faltan columnas obligatorias: ${parsed.missingColumns.join(', ')}`,
          6000,
        );

        return;
      }

      this.fileName.set(file.name);
      this.rows.set(parsed.rows);
      this.result.set(null);
      this.step.set('preview');
    } catch {
      void this.uiToast.error(
        'No pudimos leer el archivo. Verifica que sea un Excel o CSV válido.',
      );
    } finally {
      this.readingFile.set(false);
    }
  }

  async confirmUpload(): Promise<void> {
    const tiendaId = this.selectedStoreId();
    const validRows = this.validRows();

    if (
      this.uploading() ||
      !tiendaId ||
      !validRows.length
    ) {
      return;
    }

    this.uploading.set(true);

    try {
      const response = await firstValueFrom(
        this.sellerProducts.createBulk(
          validRows.map((row) =>
            toBulkRequestItem(row, tiendaId),
          ),
        ),
      );

      this.addRegisteredToSellerList(
        response.productosRegistrados,
      );

      // Las filas rechazadas en la vista previa
      // no se envían, pero forman parte del
      // resultado del archivo.
      const localErrors: BulkProductError[] =
        this.invalidRows().map((row) => ({
          fila: row.fila,
          codigo: row.codigo || null,
          motivos: row.errores,
        }));

      const errores = [
        ...localErrors,
        ...response.errores,
      ].sort((a, b) => a.fila - b.fila);

      this.result.set({
        totalRecibidos: this.rows().length,
        registrados: response.registrados,
        rechazados: errores.length,
        errores,
      });

      this.step.set('result');

      if (response.registrados > 0) {
        void this.uiToast.success(
          `${response.registrados} productos registrados correctamente`,
        );
      } else {
        void this.uiToast.warning(
          'No se registró ningún producto',
        );
      }
    } catch (error) {
      void this.uiToast.error(
        getApiErrorMessage(
          error,
          'No pudimos completar la carga masiva',
        ),
      );
    } finally {
      this.uploading.set(false);
    }
  }

  reset(): void {
    this.rows.set([]);
    this.fileName.set(null);
    this.result.set(null);
    this.step.set('select');
  }

  goToProducts(): void {
    void this.router.navigate([
      '/vendedor/productos',
    ]);
  }

  formatPrice(price: number | null): string {
    return price === null
      ? '—'
      : `S/ ${price.toFixed(2)}`;
  }

  formatStatus(status: boolean | null): string {
    if (status === null) {
      return '—';
    }

    return status ? 'Activo' : 'Inactivo';
  }

  /**
   * La lista "Mis productos" aún se alimenta del
   * almacenamiento local: se agregan ahí los
   * productos registrados en el API.
   */
  private addRegisteredToSellerList(
    registered: {
      fila: number;
      id: number;
    }[],
  ): void {
    const rowsByLine = new Map(
      this.rows().map((row) => [row.fila, row]),
    );

    try {
      for (const product of registered) {
        const row = rowsByLine.get(product.fila);

        if (!row) {
          continue;
        }

        this.demoStore.createProduct(
          {
            nombre: row.nombre,
            codigo: row.codigo,
            categoria: row.categoria,
            descripcion: row.descripcion,
            precio: row.precio ?? 0,
            stock: row.stock ?? 0,
            marca: row.marca,
            material: row.material,
            tallas: row.tallas,
            colores: row.colores,
            activo: row.estado ?? true,
            consentimientoIa: false,
            imageUrl: null,
          },
          product.id,
        );
      }
    } catch {
      /* La lista local es secundaria. */
    }
  }
}
