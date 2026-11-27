import {
  HttpClient,
  HttpErrorResponse,
} from '@angular/common/http';
import {
  inject,
  Injectable,
} from '@angular/core';
import { Observable } from 'rxjs';

import { environment } from '@environments/environment';
import {
  ApiErrorResponse,
  BulkCreateProductsResponse,
  BulkProductRequestItem,
  CreatedSellerProduct,
  CreateSellerProductRequest,
  SellerProductAttributes,
  SellerStore,
  UploadedProductImage,
} from '@features/seller/models/seller-product-api.models';

/**
 * Productos del vendedor conectados al API.
 */
@Injectable({
  providedIn: 'root',
})
export class SellerProductsService {
  private readonly http = inject(HttpClient);

  private readonly apiUrl = environment.apiUrl;

  getMyStores(): Observable<SellerStore[]> {
    return this.http.get<SellerStore[]>(
      `${this.apiUrl}/tiendas/mis-tiendas`,
    );
  }

  create(
    product: CreateSellerProductRequest,
  ): Observable<CreatedSellerProduct> {
    return this.http.post<CreatedSellerProduct>(
      `${this.apiUrl}/productos`,
      product,
    );
  }

  uploadImage(
    productId: number,
    file: File,
  ): Observable<UploadedProductImage> {
    const formData = new FormData();

    formData.append('archivo', file, file.name);

    return this.http.post<UploadedProductImage>(
      `${this.apiUrl}/productos/${productId}/imagenes`,
      formData,
    );
  }

  createBulk(
    products: BulkProductRequestItem[],
  ): Observable<BulkCreateProductsResponse> {
    return this.http.post<BulkCreateProductsResponse>(
      `${this.apiUrl}/productos/masivo`,
      {
        productos: products,
      },
    );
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
