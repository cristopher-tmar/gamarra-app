/**
 * Modelos de los endpoints de productos del
 * vendedor en el API (`/tiendas/mis-tiendas`,
 * `/productos`, `/productos/masivo` y
 * `/productos/:id/imagenes`).
 */

export interface SellerStore {
  id: number;
  codigo: string;
  nombre: string;
  descripcion: string | null;
  galeria: string;
  piso: string | null;
  numeroLocal: string;
  telefono: string | null;
  estado: boolean;
  _count?: {
    productos: number;
  };
}

export interface SellerProductAttributes {
  marca?: string;
  material?: string;
  tallas?: string[];
  colores?: string[];
}

export interface CreateSellerProductRequest {
  tiendaId: number;
  codigo: string;
  nombre: string;
  categoria: string;
  descripcion?: string;
  precio: number;
  stock: number;
  atributos?: SellerProductAttributes;
  estado?: boolean;
}

export interface CreatedSellerProduct {
  id: number;
  tiendaId: number;
  codigo: string;
  nombre: string;
  categoria: string;
  descripcion: string | null;
  precio: string | number;
  stock: number;
  atributos: SellerProductAttributes | null;
  estado: boolean;
}

/** Cambios de `PATCH /productos/:id`. */
export interface UpdateSellerProductRequest {
  codigo?: string;
  nombre?: string;
  categoria?: string;
  /** `null` borra la descripción. */
  descripcion?: string | null;
  precio?: number;
  stock?: number;
  atributos?: SellerProductAttributes;
  estado?: boolean;
}

export type ImageProcessingStatus =
  | 'PENDIENTE'
  | 'PROCESANDO'
  | 'PROCESADA'
  | 'ERROR';

/** Imagen persistida (`productoImagenSelect`). */
export interface SellerApiImage {
  id: number;
  productoId: number;
  url: string;
  nombreOriginal: string | null;
  mimeType: string | null;
  tamanioBytes: number | null;
  principal: boolean;
  orden: number;
  estado: boolean;
  estadoProcesamiento: ImageProcessingStatus;
  mensajeError: string | null;
}

/** Producto de `GET /productos` y `GET /productos/:id`. */
export interface SellerApiProduct {
  id: number;
  tiendaId: number;
  codigo: string;
  nombre: string;
  categoria: string;
  descripcion: string | null;
  /** Prisma serializa Decimal como texto. */
  precio: string | number;
  stock: number;
  atributos: SellerProductAttributes | null;
  estado: boolean;
  fechaCreacion: string;
  fechaModificacion: string;
  imagenes: SellerApiImage[];
  /** Solo en `GET /productos`. */
  vistas?: number;
  contactos?: number;
}

export interface UploadedProductImage {
  mensaje: string;
  imagenId: number;
  productoId: number;
  estadoProcesamiento: string;
}

export interface BulkProductRequestItem
  extends CreateSellerProductRequest {
  /** Fila del archivo de origen (Excel/CSV). */
  fila: number;
}

export interface BulkRegisteredProduct {
  fila: number;
  id: number;
  codigo: string;
  nombre: string;
}

export interface BulkProductError {
  fila: number;
  codigo: string | null;
  motivos: string[];
}

export interface BulkCreateProductsResponse {
  totalRecibidos: number;
  registrados: number;
  rechazados: number;
  productosRegistrados: BulkRegisteredProduct[];
  errores: BulkProductError[];
}

/** Formato de error del GlobalExceptionFilter del API. */
export interface ApiErrorResponse {
  mensaje?: string;
  errores?: string[];
}
