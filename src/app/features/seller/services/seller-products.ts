import {
  HttpClient,
  HttpErrorResponse,
} from '@angular/common/http';
import {
  inject,
  Injectable,
} from '@angular/core';
import {
  firstValueFrom,
  Observable,
  tap,
} from 'rxjs';

import { environment } from '@environments/environment';
import {
  CatalogInvalidationService,
} from '@features/catalog/services/catalog-invalidation';
import {
  ApiErrorResponse,
  BulkCreateProductsResponse,
  BulkProductRequestItem,
  CreatedSellerProduct,
  CreateSellerProductRequest,
  SellerApiProduct,
  SellerProductAttributes,
  SellerStore,
  UpdateSellerProductRequest,
  UploadedProductImage,
} from '@features/seller/models/seller-product-api.models';
import {
  SellerProduct,
} from '@features/seller/models/seller-product.models';

/** Paso actual de la sincronización de imágenes. */
export interface ImageSyncProgress {
  action: 'delete' | 'upload';
  /** Posición desde 1. */
  current: number;
  total: number;
}

export interface ImageSyncResult {
  deleteErrors: {
    imageId: number;
    message: string;
  }[];
  uploadErrors: {
    file: File;
    message: string;
  }[];
}

/**
 * Convierte un producto del API al modelo que
 * usa la lista del vendedor.
 */
export function toSellerProduct(
  product: SellerApiProduct,
): SellerProduct {
  const attributes = product.atributos ?? {};

  return {
    id: product.id,
    catalogProductId: product.id,
    codigo: product.codigo,
    nombre: product.nombre,
    categoria: product.categoria,
    descripcion: product.descripcion ?? '',
    precio: Number(product.precio),
    stock: product.stock,
    marca: attributes.marca ?? '',
    material: attributes.material ?? '',
    tallas: (attributes.tallas ?? []).join(', '),
    colores: (attributes.colores ?? []).join(', '),
    activo: product.estado,
    consentimientoIa: product.imagenes.length > 0,
    imageUrl: getMainImage(product)?.url ?? null,
    views: product.vistas ?? 0,
    contacts: product.contactos ?? 0,
    fechaCreacion: product.fechaCreacion,
    fechaModificacion: product.fechaModificacion,
  };
}

/** Imagen principal; si no hay, la primera por orden. */
export function getMainImage(
  product: Pick<SellerApiProduct, 'imagenes'>,
) {
  return (
    product.imagenes.find((image) => image.principal) ??
    [...product.imagenes].sort(
      (a, b) => a.orden - b.orden,
    )[0] ??
    null
  );
}

/**
 * Productos del vendedor conectados al API.
 */
@Injectable({
  providedIn: 'root',
})
export class SellerProductsService {
  private readonly http = inject(HttpClient);

  private readonly catalogInvalidation =
    inject(CatalogInvalidationService);

  private readonly apiUrl = environment.apiUrl;

  getMyStores(): Observable<SellerStore[]> {
    return this.http.get<SellerStore[]>(
      `${this.apiUrl}/tiendas/mis-tiendas`,
    );
  }

  /** Productos del vendedor autenticado. */
  list(): Observable<SellerApiProduct[]> {
    return this.http.get<SellerApiProduct[]>(
      `${this.apiUrl}/productos`,
    );
  }

  getById(
    productId: number,
  ): Observable<SellerApiProduct> {
    return this.http.get<SellerApiProduct>(
      `${this.apiUrl}/productos/${productId}`,
    );
  }

  create(
    product: CreateSellerProductRequest,
  ): Observable<CreatedSellerProduct> {
    return this.http
      .post<CreatedSellerProduct>(
        `${this.apiUrl}/productos`,
        product,
      )
      .pipe(this.invalidateCatalog());
  }

  update(
    productId: number,
    changes: UpdateSellerProductRequest,
  ): Observable<SellerApiProduct> {
    return this.http
      .patch<SellerApiProduct>(
        `${this.apiUrl}/productos/${productId}`,
        changes,
      )
      .pipe(this.invalidateCatalog());
  }

  remove(productId: number): Observable<unknown> {
    return this.http
      .delete(
        `${this.apiUrl}/productos/${productId}`,
      )
      .pipe(this.invalidateCatalog());
  }

  deleteImage(imageId: number): Observable<unknown> {
    return this.http
      .delete(
        `${this.apiUrl}/producto-imagenes/${imageId}`,
      )
      .pipe(this.invalidateCatalog());
  }

  /**
   * Marca el catálogo público como desactualizado
   * cuando la operación termina, también si falla:
   * un error parcial (por ejemplo, imagen subida
   * pero no procesada) puede haber cambiado datos.
   */
  private invalidateCatalog<T>() {
    return tap<T>({
      next: () =>
        this.catalogInvalidation.invalidate(),
      error: () =>
        this.catalogInvalidation.invalidate(),
    });
  }

  /**
   * Sincroniza las imágenes de un producto ya
   * guardado: primero elimina las retiradas y
   * luego sube una por una las nuevas. No se
   * detiene ante un error; devuelve qué falló
   * y por qué para informarlo al usuario.
   */
  async syncImages(
    productId: number,
    removedImageIds: number[],
    newFiles: File[],
    onProgress?: (
      progress: ImageSyncProgress,
    ) => void,
  ): Promise<ImageSyncResult> {
    const result: ImageSyncResult = {
      deleteErrors: [],
      uploadErrors: [],
    };

    for (const [index, imageId] of removedImageIds.entries()) {
      onProgress?.({
        action: 'delete',
        current: index + 1,
        total: removedImageIds.length,
      });

      try {
        await firstValueFrom(
          this.deleteImage(imageId),
        );
      } catch (error) {
        result.deleteErrors.push({
          imageId,
          message: getApiErrorMessage(
            error,
            'error desconocido',
          ),
        });
      }
    }

    for (const [index, file] of newFiles.entries()) {
      onProgress?.({
        action: 'upload',
        current: index + 1,
        total: newFiles.length,
      });

      try {
        await firstValueFrom(
          this.uploadImage(productId, file),
        );
      } catch (error) {
        result.uploadErrors.push({
          file,
          message: getApiErrorMessage(
            error,
            'error desconocido',
          ),
        });
      }
    }

    return result;
  }

  uploadImage(
    productId: number,
    file: File,
  ): Observable<UploadedProductImage> {
    const formData = new FormData();

    formData.append('archivo', file, file.name);

    return this.http
      .post<UploadedProductImage>(
        `${this.apiUrl}/productos/${productId}/imagenes`,
        formData,
      )
      .pipe(this.invalidateCatalog());
  }

  createBulk(
    products: BulkProductRequestItem[],
  ): Observable<BulkCreateProductsResponse> {
    return this.http
      .post<BulkCreateProductsResponse>(
        `${this.apiUrl}/productos/masivo`,
        {
          productos: products,
        },
      )
      .pipe(this.invalidateCatalog());
  }
}

/**
 * Separa una lista escrita con comas
 * ("S, M, L") y descarta valores vacíos.
 */
export function splitCommaList(
  value: string,
): string[] {
  return value
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);
}

/**
 * Arma el JSON de atributos que espera el API
 * omitiendo los campos vacíos. Devuelve
 * `undefined` si no hay ningún atributo.
 */
export function buildProductAttributes(values: {
  marca: string;
  material: string;
  tallas: string;
  colores: string;
}): SellerProductAttributes | undefined {
  const attributes: SellerProductAttributes = {};

  const marca = values.marca.trim();
  const material = values.material.trim();
  const tallas = splitCommaList(values.tallas);
  const colores = splitCommaList(values.colores);

  if (marca) {
    attributes.marca = marca;
  }

  if (material) {
    attributes.material = material;
  }

  if (tallas.length) {
    attributes.tallas = tallas;
  }

  if (colores.length) {
    attributes.colores = colores;
  }

  return Object.keys(attributes).length
    ? attributes
    : undefined;
}

/**
 * Convierte un error HTTP del API en un mensaje
 * legible para mostrar en un toast.
 */
export function getApiErrorMessage(
  error: unknown,
  fallback: string,
): string {
  if (!(error instanceof HttpErrorResponse)) {
    return fallback;
  }

  if (error.status === 0) {
    return 'No pudimos conectar con el servidor. Verifica tu conexión.';
  }

  const body =
    error.error as ApiErrorResponse | null;

  if (body?.errores?.length) {
    return body.errores.join('. ');
  }

  return body?.mensaje ?? fallback;
}
