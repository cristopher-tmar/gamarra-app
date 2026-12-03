import {
  HttpErrorResponse,
} from '@angular/common/http';
import {
  ChangeDetectorRef,
  Component,
  inject,
  OnDestroy,
  OnInit,
} from '@angular/core';
import {
  FormControl,
  FormGroup,
  ReactiveFormsModule,
  Validators,
} from '@angular/forms';
import {
  ActivatedRoute,
  Router,
} from '@angular/router';
import {
  IonContent,
  IonIcon,
  IonSpinner,
} from '@ionic/angular';
import {
  addIcons,
} from 'ionicons';
import {
  addOutline,
  arrowBackOutline,
  checkmarkCircleOutline,
  closeOutline,
  cloudUploadOutline,
  imageOutline,
  informationCircleOutline,
  saveOutline,
  shieldCheckmarkOutline,
  trashOutline,
} from 'ionicons/icons';
import {
  firstValueFrom,
} from 'rxjs';

import {
  CreateSellerProductRequest,
  SellerApiImage,
  SellerApiProduct,
  SellerStore,
  UpdateSellerProductRequest,
} from '@features/seller/models/seller-product-api.models';
import {
  buildProductAttributes,
  getApiErrorMessage,
  ImageSyncResult,
  SellerProductsService,
} from '@features/seller/services/seller-products';
import {
  UiToastService,
} from '@shared/services/ui-toast';

const MAX_IMAGE_SIZE_BYTES =
  10 * 1024 * 1024;

const ALLOWED_IMAGE_TYPES = [
  'image/jpeg',
  'image/png',
  'image/webp',
];

/** Fotografía elegida que aún no se sube al API. */
interface PendingImage {
  file: File;
  previewUrl: string;
}

@Component({
  selector:
    'app-seller-product-form',
  templateUrl:
    './seller-product-form.page.html',
  styleUrls: [
    './seller-product-form.page.scss',
  ],
  imports: [
    IonContent,
    IonIcon,
    IonSpinner,
    ReactiveFormsModule,
  ],
})
export class SellerProductFormPage
  implements OnInit, OnDestroy {
  private readonly sellerProducts =
    inject(SellerProductsService);

  /** Imágenes ya guardadas en el API (sin las retiradas). */
  existingImages: SellerApiImage[] = [];

  /** Imágenes guardadas que el usuario quitó. */
  removedImageIds: number[] = [];

  /** Archivos nuevos, pendientes de subir. */
  newImages: PendingImage[] = [];

  saving = false;
  saved = false;
  saveStep = '';

  loadingProduct = false;

  stores: SellerStore[] = [];
  loadingStores = false;
  storesError = false;

  /**
   * Id real del producto creado en esta pantalla.
   * Si la imagen falla tras crear el producto, el
   * siguiente intento actualiza en vez de crear
   * un duplicado.
   */
  private createdProductId: number | null = null;

  categories = [
    'Polos',
    'Poleras',
    'Casacas',
    'Pantalones',
    'Vestidos',
    'Accesorios',
  ];

  readonly productForm =
    new FormGroup({
      tiendaId: new FormControl<
        number | null
      >(
        null,
        {
          validators: [
            Validators.required,
          ],
        },
      ),
      nombre: new FormControl(
        '',
        {
          nonNullable: true,
          validators: [
            Validators.required,
            Validators.minLength(3),
            Validators.maxLength(120),
          ],
        },
      ),
      codigo: new FormControl(
        '',
        {
          nonNullable: true,
          validators: [
            Validators.required,
            Validators.maxLength(20),
          ],
        },
      ),
      categoria: new FormControl(
        'Polos',
        {
          nonNullable: true,
          validators: [
            Validators.required,
          ],
        },
      ),
      descripcion: new FormControl(
        '',
        {
          nonNullable: true,
        },
      ),
      precio: new FormControl(
        0,
        {
          nonNullable: true,
          validators: [
            Validators.required,
            Validators.min(1),
          ],
        },
      ),
      stock: new FormControl(
        0,
        {
          nonNullable: true,
          validators: [
            Validators.required,
            Validators.min(0),
            Validators.pattern(/^\d+$/),
          ],
        },
      ),
      marca: new FormControl(
        '',
        {
          nonNullable: true,
        },
      ),
      material: new FormControl(
        '',
        {
          nonNullable: true,
        },
      ),
      tallas: new FormControl(
        '',
        {
          nonNullable: true,
        },
      ),
      colores: new FormControl(
        '',
        {
          nonNullable: true,
        },
      ),
      activo: new FormControl(
        true,
        {
          nonNullable: true,
        },
      ),
      /**
       * Obligatorio solo cuando hay fotografías
       * nuevas que se procesarán con IA.
       */
      consentimientoIa:
        new FormControl(
          false,
          {
            nonNullable: true,
          },
        ),
    });

  constructor(
    private readonly route:
      ActivatedRoute,
    private readonly router:
      Router,
    private readonly uiToast:
      UiToastService,
    private readonly changeDetectorRef:
      ChangeDetectorRef,
  ) {
    addIcons({
      addOutline,
      arrowBackOutline,
      checkmarkCircleOutline,
      closeOutline,
      cloudUploadOutline,
      imageOutline,
      informationCircleOutline,
      saveOutline,
      shieldCheckmarkOutline,
      trashOutline,
    });
  }

  ngOnInit(): void {
    if (this.isEditMode) {
      // El producto ya pertenece a una tienda.
      this.productForm.controls.tiendaId
        .disable();

      void this.loadProduct();

      return;
    }

    void this.loadStores();
  }

  ngOnDestroy(): void {
    for (const image of this.newImages) {
      URL.revokeObjectURL(image.previewUrl);
    }
  }

  async loadStores(): Promise<void> {
    this.loadingStores = true;
    this.storesError = false;

    try {
      this.stores = await firstValueFrom(
        this.sellerProducts.getMyStores(),
      );

      if (this.stores.length === 1) {
        this.productForm.controls.tiendaId
          .setValue(this.stores[0].id);
      }
    } catch (error) {
      this.storesError = true;

      void this.uiToast.error(
        getApiErrorMessage(
          error,
          'No pudimos cargar tus tiendas',
        ),
      );
    } finally {
      this.loadingStores = false;
      this.changeDetectorRef.markForCheck();
    }
  }

  /** Id del producto en la ruta (/productos/:id/editar). */
  get productId(): number | null {
    const value =
      this.route.snapshot.paramMap
        .get('productoId');

    if (!value) {
      return null;
    }

    const productId = Number(value);

    return Number.isInteger(productId)
      ? productId
      : null;
  }

  get isEditMode(): boolean {
    return this.productId !== null;
  }

  get pageTitle(): string {
    return this.isEditMode
      ? 'Editar producto'
      : 'Nuevo producto';
  }

  get submitLabel(): string {
    return this.isEditMode ||
      this.createdProductId !== null
      ? 'Guardar cambios'
      : 'Registrar producto';
  }

  get hasImages(): boolean {
    return (
      this.existingImages.length > 0 ||
      this.newImages.length > 0
    );
  }

  selectImage(
    input: HTMLInputElement,
  ): void {
    input.click();
  }

  fieldError(
    field:
      | 'tiendaId'
      | 'nombre'
      | 'codigo'
      | 'precio'
      | 'stock',
  ): string | undefined {
    const control =
      this.productForm.controls[field];

    if (
      !control.touched ||
      control.valid
    ) {
      return undefined;
    }

    if (control.hasError('required')) {
      return field === 'tiendaId'
        ? 'Selecciona la tienda del producto'
        : 'Este campo es obligatorio';
    }

    if (control.hasError('duplicate')) {
      return 'Ya tienes un producto con este código';
    }

    if (control.hasError('minlength')) {
      return 'Ingresa al menos 3 caracteres';
    }

    if (control.hasError('maxlength')) {
      return 'El texto es demasiado largo';
    }

    if (control.hasError('min')) {
      return field === 'precio'
        ? 'El precio debe ser mayor o igual a S/ 1'
        : 'El stock no puede ser negativo';
    }

    if (control.hasError('pattern')) {
      return 'Ingresa un número entero';
    }

    return 'Valor no válido';
  }

  /**
   * Guarda el `File` original para enviarlo al
   * API; la vista previa es una URL temporal.
   */
  handleImageSelection(
    event: Event,
  ): void {
    const input =
      event.target as HTMLInputElement;

    for (const file of Array.from(input.files ?? [])) {
      if (
        !ALLOWED_IMAGE_TYPES.includes(file.type)
      ) {
        void this.uiToast.error(
          `${file.name}: selecciona una imagen JPG, PNG o WebP`,
        );
        continue;
      }

      if (file.size > MAX_IMAGE_SIZE_BYTES) {
        void this.uiToast.error(
          `${file.name}: la imagen supera el máximo de 10 MB`,
        );
        continue;
      }

      if (this.isDuplicateFile(file)) {
        void this.uiToast.warning(
          `${file.name} ya está en el producto`,
        );
        continue;
      }

      this.newImages = [
        ...this.newImages,
        {
          file,
          previewUrl: URL.createObjectURL(file),
        },
      ];
    }

    input.value = '';
    this.changeDetectorRef.markForCheck();
  }

  removeExistingImage(
    image: SellerApiImage,
  ): void {
    this.existingImages =
      this.existingImages.filter(
        (item) => item.id !== image.id,
      );

    this.removedImageIds = [
      ...this.removedImageIds,
      image.id,
    ];
  }

  removeNewImage(
    image: PendingImage,
  ): void {
    URL.revokeObjectURL(image.previewUrl);

    this.newImages = this.newImages.filter(
      (item) => item !== image,
    );
  }

  imageStatusLabel(
    image: SellerApiImage,
  ): string | null {
    switch (image.estadoProcesamiento) {
      case 'PENDIENTE':
      case 'PROCESANDO':
        return 'Procesando';
      case 'ERROR':
        return 'Sin procesar';
      default:
        return null;
    }
  }

  /**
   * Guardado completo:
   *   1. POST /productos o PATCH /productos/:id
   *   2. DELETE de las imágenes retiradas
   *   3. POST /productos/:id/imagenes por archivo nuevo
   *   4. GET /productos/:id con lo persistido
   *   5. Regreso a la lista, que se recarga del API
   */
  async saveProduct(): Promise<void> {
    if (
      this.saving ||
      this.saved ||
      this.loadingProduct
    ) {
      return;
    }

    const consent =
      this.productForm.controls.consentimientoIa;

    if (
      this.newImages.length &&
      !consent.value
    ) {
      consent.setErrors({
        required: true,
      });
      consent.markAsTouched();
    }

    if (this.productForm.invalid) {
      this.productForm
        .markAllAsTouched();

      void this.uiToast.warning(
        'Revisa los campos marcados antes de guardar',
      );

      return;
    }

    // Se marca antes de cualquier await: un
    // segundo clic o Enter ya no entra.
    this.saving = true;
    this.saved = false;

    let completed = false;

    try {
      completed = await this.runSave();
    } finally {
      // El botón se restaura pase lo que pase;
      // tras un éxito queda deshabilitado
      // (saved) hasta volver a la lista.
      this.saving = false;
      this.saveStep = '';
      this.changeDetectorRef.markForCheck();
    }

    if (!completed) {
      return;
    }

    // 5. Éxito total: la lista se recarga del API
    void this.uiToast.success(
      this.isEditMode
        ? 'Cambios guardados correctamente'
        : 'Producto registrado correctamente',
    );

    window.setTimeout(() => {
      void this.router.navigate([
        '/vendedor/productos',
      ]);
    }, 900);
  }

  /**
   * Ejecuta los pasos del guardado. Devuelve
   * `true` solo si todo quedó persistido.
   */
  private async runSave(): Promise<boolean> {
    // 1. Datos del producto
    this.setStep('Guardando datos...');

    let productId: number;

    try {
      productId = await this.persistProduct();
    } catch (error) {
      this.handleProductError(error);
      return false;
    }

    // 2 y 3. Imágenes (la subida incluye el
    // procesamiento para búsqueda visual)
    const sync = await this.sellerProducts.syncImages(
      productId,
      this.removedImageIds,
      this.newImages.map((image) => image.file),
      ({ action, current, total }) =>
        this.setStep(
          action === 'delete'
            ? `Eliminando imagen ${current} de ${total}...`
            : `Subiendo imagen ${current} de ${total}...`,
        ),
    );

    // 4. Resultado persistido
    this.setStep('Verificando lo guardado...');

    let persisted: SellerApiProduct | null = null;

    try {
      persisted = await firstValueFrom(
        this.sellerProducts.getById(productId),
      );
    } catch {
      /* Se informa abajo como error parcial. */
    }

    const problems = this.describeProblems(
      sync,
      persisted,
    );

    if (persisted) {
      this.applyPersisted(persisted, sync);
    }

    if (problems.length || !persisted) {
      // Las imágenes no subidas quedan como
      // pendientes y se puede volver a guardar.
      void this.uiToast.warning(
        [
          ...problems,
          ...(persisted
            ? []
            : ['No pudimos confirmar los cambios guardados. Recarga la página.']),
        ].join(' '),
        8000,
      );

      return false;
    }

    this.saved = true;

    return true;
  }

  cancel(): void {
    void this.router.navigate([
      '/vendedor/productos',
    ]);
  }

  private async persistProduct(): Promise<number> {
    const values =
      this.productForm.getRawValue();

    const common = {
      codigo: values.codigo.trim().toUpperCase(),
      nombre: values.nombre.trim(),
      categoria: values.categoria,
      precio:
        Math.round(Number(values.precio) * 100) / 100,
      stock: Math.trunc(Number(values.stock)),
      estado: values.activo,
    };

    const existingId =
      this.productId ?? this.createdProductId;

    if (existingId !== null) {
      const changes: UpdateSellerProductRequest = {
        ...common,
        descripcion:
          values.descripcion.trim() || null,
        // {} limpia atributos que el usuario borró.
        atributos:
          buildProductAttributes(values) ?? {},
      };

      await firstValueFrom(
        this.sellerProducts.update(
          existingId,
          changes,
        ),
      );

      return existingId;
    }

    const request: CreateSellerProductRequest = {
      ...common,
      tiendaId: Number(values.tiendaId),
      descripcion:
        values.descripcion.trim() || undefined,
      atributos: buildProductAttributes(values),
    };

    const created = await firstValueFrom(
      this.sellerProducts.create(request),
    );

    this.createdProductId = created.id;

    return created.id;
  }

  private handleProductError(
    error: unknown,
  ): void {
    if (
      error instanceof HttpErrorResponse &&
      error.status === 409
    ) {
      this.productForm.controls.codigo
        .setErrors({
          duplicate: true,
        });
      this.productForm.controls.codigo
        .markAsTouched();
    }

    void this.uiToast.error(
      getApiErrorMessage(
        error,
        'No pudimos guardar el producto',
      ),
    );
  }

  /**
   * Arma los mensajes de error parcial. Si una
   * subida falló pero el API sí registró la
   * imagen (por ejemplo, falló el servicio de
   * visión), se informa como no procesada.
   */
  private describeProblems(
    sync: ImageSyncResult,
    persisted: SellerApiProduct | null,
  ): string[] {
    const problems: string[] = [];

    for (const failure of sync.uploadErrors) {
      const stored = persisted
        ? findStoredImage(persisted, failure.file)
        : undefined;

      problems.push(
        stored
          ? `El producto se guardó y la imagen ${failure.file.name} se subió, pero no pudo procesarse: ${failure.message}.`
          : `El producto se guardó, pero la imagen no pudo subirse: ${failure.message}.`,
      );
    }

    for (const failure of sync.deleteErrors) {
      problems.push(
        `El producto se guardó, pero no se pudo quitar una imagen: ${failure.message}.`,
      );
    }

    return problems;
  }

  /**
   * Muestra lo que quedó guardado. Las imágenes
   * que no llegaron al API siguen pendientes para
   * reintentar.
   */
  private applyPersisted(
    product: SellerApiProduct,
    sync: ImageSyncResult,
  ): void {
    this.existingImages = product.imagenes;

    const failedDeletes = new Set(
      sync.deleteErrors.map(
        (failure) => failure.imageId,
      ),
    );

    this.removedImageIds =
      this.removedImageIds.filter((id) =>
        failedDeletes.has(id),
      );

    this.existingImages =
      this.existingImages.filter(
        (image) => !failedDeletes.has(image.id),
      );

    const pending = this.newImages.filter(
      (image) =>
        sync.uploadErrors.some(
          (failure) => failure.file === image.file,
        ) &&
        !findStoredImage(product, image.file),
    );

    for (const image of this.newImages) {
      if (!pending.includes(image)) {
        URL.revokeObjectURL(image.previewUrl);
      }
    }

    this.newImages = pending;
  }

  private async loadProduct(): Promise<void> {
    const productId = this.productId;

    if (productId === null) {
      return;
    }

    this.loadingProduct = true;

    try {
      const product = await firstValueFrom(
        this.sellerProducts.getById(productId),
      );

      const attributes = product.atributos ?? {};

      if (
        !this.categories.includes(product.categoria)
      ) {
        this.categories = [
          ...this.categories,
          product.categoria,
        ];
      }

      this.productForm.patchValue({
        tiendaId: product.tiendaId,
        nombre: product.nombre,
        codigo: product.codigo,
        categoria: product.categoria,
        descripcion: product.descripcion ?? '',
        precio: Number(product.precio),
        stock: product.stock,
        marca: attributes.marca ?? '',
        material: attributes.material ?? '',
        tallas: (attributes.tallas ?? []).join(', '),
        colores: (attributes.colores ?? []).join(', '),
        activo: product.estado,
      });

      this.existingImages = product.imagenes;
    } catch (error) {
      void this.uiToast.warning(
        getApiErrorMessage(
          error,
          'El producto no existe o fue eliminado',
        ),
      );

      void this.router.navigate([
        '/vendedor/productos',
      ]);
    } finally {
      this.loadingProduct = false;
      this.changeDetectorRef.markForCheck();
    }
  }

  private isDuplicateFile(file: File): boolean {
    return (
      this.newImages.some(
        (image) =>
          image.file.name === file.name &&
          image.file.size === file.size &&
          image.file.lastModified === file.lastModified,
      ) ||
      this.existingImages.some(
        (image) =>
          image.nombreOriginal === file.name &&
          image.tamanioBytes === file.size,
      )
    );
  }

  private setStep(step: string): void {
    this.saveStep = step;
    this.changeDetectorRef.markForCheck();
  }
}

function findStoredImage(
  product: SellerApiProduct,
  file: File,
): SellerApiImage | undefined {
  return product.imagenes.find(
    (image) =>
      image.nombreOriginal === file.name &&
      image.tamanioBytes === file.size,
  );
}
