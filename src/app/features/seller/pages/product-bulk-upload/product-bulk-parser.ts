import {
  read,
  utils,
  writeFileXLSX,
} from 'xlsx';

import {
  BulkProductRequestItem,
} from '@features/seller/models/seller-product-api.models';
import {
  buildProductAttributes,
} from '@features/seller/services/seller-products';

/**
 * Lectura y validación del archivo de carga
 * masiva (Excel o CSV) antes de enviarlo al API.
 *
 * Las reglas replican las de CreateProductoDto
 * para mostrar los errores en la vista previa;
 * el API vuelve a validar cada fila.
 */

export const BULK_COLUMNS = [
  'codigo',
  'nombre',
  'categoria',
  'precio',
  'stock',
  'descripcion',
  'marca',
  'material',
  'tallas',
  'colores',
  'estado',
] as const;

export type BulkColumn =
  (typeof BULK_COLUMNS)[number];

export const REQUIRED_BULK_COLUMNS:
  readonly BulkColumn[] = [
    'codigo',
    'nombre',
    'categoria',
    'precio',
    'stock',
  ];

export const MAX_BULK_ROWS = 500;

export const MAX_BULK_FILE_SIZE_BYTES =
  5 * 1024 * 1024;

export const ALLOWED_BULK_EXTENSIONS = [
  '.xlsx',
  '.xls',
  '.csv',
];

export interface SpreadsheetRecord {
  /** Número de fila en el archivo (1 = cabecera). */
  fila: number;
  values: Record<string, unknown>;
}

export interface ParsedBulkRow {
  fila: number;
  codigo: string;
  nombre: string;
  categoria: string;
  descripcion: string;
  precio: number | null;
  stock: number | null;
  marca: string;
  material: string;
  tallas: string;
  colores: string;
  estado: boolean | null;
  errores: string[];
}

export interface BulkParseResult {
  rows: ParsedBulkRow[];
  missingColumns: BulkColumn[];
}

const TRUE_VALUES = new Set([
  'true',
  '1',
  'si',
  'activo',
]);

const FALSE_VALUES = new Set([
  'false',
  '0',
  'no',
  'inactivo',
]);

/**
 * Lee la primera hoja de un .xlsx/.xls o un .csv
 * y devuelve una fila por registro, conservando
 * el número de fila real del archivo.
 */
export async function readSpreadsheet(
  file: File,
): Promise<SpreadsheetRecord[]> {
  const isCsv = file.name
    .toLowerCase()
    .endsWith('.csv');

  // En CSV se lee como texto (respeta UTF-8) y
  // sin convertir valores: "001" sigue siendo
  // "001". El separador (, o ;) se detecta solo.
  const workbook = isCsv
    ? read(await file.text(), {
      type: 'string',
      raw: true,
    })
    : read(await file.arrayBuffer(), {
      type: 'array',
    });

  const sheetName = workbook.SheetNames[0];

  if (!sheetName) {
    return [];
  }

  const records = utils.sheet_to_json<
    Record<string, unknown>
  >(
    workbook.Sheets[sheetName],
    {
      defval: '',
      blankrows: false,
    },
  );

  return records
    .map((values, index) => {
      const rowNumber = (
        values as { __rowNum__?: unknown }
      ).__rowNum__;

      return {
        fila:
          typeof rowNumber === 'number'
            ? rowNumber + 1
            : index + 2,
        values,
      };
    })
    .filter((record) =>
      Object.values(record.values).some(
        (value) => toText(value) !== '',
      ),
    );
}

/** Descarga una plantilla .xlsx con las columnas esperadas. */
export function downloadBulkTemplate(): void {
  const sheet = utils.aoa_to_sheet([
    [...BULK_COLUMNS],
    [
      'POL-101',
      'Polo oversize negro',
      'Polos',
      49.9,
      12,
      'Polo de algodón de corte oversize',
      'Topitop',
      'Algodón',
      'S, M, L',
      'Negro',
      'activo',
    ],
  ]);

  const workbook = utils.book_new();

  utils.book_append_sheet(
    workbook,
    sheet,
    'Productos',
  );

  writeFileXLSX(
    workbook,
    'plantilla-carga-productos.xlsx',
  );
}

export function normalizeHeader(
  header: string,
): string {
  return removeAccents(header)
    .trim()
    .toLowerCase()
    .replace(/\s+/g, '');
}

export function parseBulkRecords(
  records: SpreadsheetRecord[],
): BulkParseResult {
  const headers = new Set(
    records.flatMap((record) =>
      Object.keys(record.values).map(
        normalizeHeader,
      ),
    ),
  );

  const missingColumns =
    REQUIRED_BULK_COLUMNS.filter(
      (column) => !headers.has(column),
    );

  const rows = records.map((record) =>
    parseRow(
      record.fila,
      normalizeKeys(record.values),
    ),
  );

  markDuplicatedCodes(rows);

  return {
    rows,
    missingColumns,
  };
}

export function toBulkRequestItem(
  row: ParsedBulkRow,
  tiendaId: number,
): BulkProductRequestItem {
  return {
    fila: row.fila,
    tiendaId,
    codigo: row.codigo,
    nombre: row.nombre,
    categoria: row.categoria,
    descripcion: row.descripcion || undefined,
    precio: row.precio ?? 0,
    stock: row.stock ?? 0,
    atributos: buildProductAttributes(row),
    estado: row.estado ?? true,
  };
}

function parseRow(
  fila: number,
  values: Partial<Record<BulkColumn, unknown>>,
): ParsedBulkRow {
  const errores: string[] = [];

  const codigo = toText(values.codigo)
    .toUpperCase();
  const nombre = toText(values.nombre);
  const categoria = toText(values.categoria);
  const descripcion = toText(values.descripcion);

  requireText(errores, codigo, 'El código', 20);
  requireText(errores, nombre, 'El nombre', 150);
  requireText(errores, categoria, 'La categoría', 80);

  if (descripcion.length > 500) {
    errores.push(
      'La descripción no puede superar los 500 caracteres',
    );
  }

  const precio = parsePrice(values.precio, errores);
  const stock = parseStock(values.stock, errores);
  const estado = parseStatus(values.estado, errores);

  return {
    fila,
    codigo,
    nombre,
    categoria,
    descripcion,
    precio,
    stock,
    marca: toText(values.marca),
    material: toText(values.material),
    tallas: toText(values.tallas),
    colores: toText(values.colores),
    estado,
    errores,
  };
}

function requireText(
  errores: string[],
  value: string,
  label: string,
  maxLength: number,
): void {
  if (!value) {
    errores.push(`${label} es obligatorio`);
  } else if (value.length > maxLength) {
    errores.push(
      `${label} no puede superar los ${maxLength} caracteres`,
    );
  }
}

function parsePrice(
  value: unknown,
  errores: string[],
): number | null {
  const text = toText(value);

  if (!text) {
    errores.push('El precio es obligatorio');
    return null;
  }

  const price =
    typeof value === 'number'
      ? value
      : Number(
        text
          .replace(/^S\/\s*/i, '')
          .replace(/\s/g, '')
          .replace(/,(?=\d{1,2}$)/, '.'),
      );

  if (!Number.isFinite(price)) {
    errores.push('El precio debe ser un número');
    return null;
  }

  if (price < 0) {
    errores.push('El precio no puede ser menor que 0');
    return null;
  }

  return Math.round(price * 100) / 100;
}

function parseStock(
  value: unknown,
  errores: string[],
): number | null {
  const text = toText(value);

  if (!text) {
    errores.push('El stock es obligatorio');
    return null;
  }

  const stock =
    typeof value === 'number'
      ? value
      : Number(text);

  if (!Number.isInteger(stock)) {
    errores.push('El stock debe ser un número entero');
    return null;
  }

  if (stock < 0) {
    errores.push('El stock no puede ser menor que 0');
    return null;
  }

  return stock;
}

function parseStatus(
  value: unknown,
  errores: string[],
): boolean | null {
  if (typeof value === 'boolean') {
    return value;
  }

  const text = normalizeHeader(toText(value));

  if (!text) {
    return true;
  }

  if (TRUE_VALUES.has(text)) {
    return true;
  }

  if (FALSE_VALUES.has(text)) {
    return false;
  }

  errores.push(
    'El estado debe ser true, false, 1, 0, sí, no, activo o inactivo',
  );

  return null;
}

function markDuplicatedCodes(
  rows: ParsedBulkRow[],
): void {
  const firstRowByCode =
    new Map<string, number>();

  for (const row of rows) {
    if (!row.codigo) {
      continue;
    }

    const firstRow =
      firstRowByCode.get(row.codigo);

    if (firstRow === undefined) {
      firstRowByCode.set(row.codigo, row.fila);
    } else {
      row.errores.push(
        `El código ${row.codigo} está repetido en el archivo (fila ${firstRow})`,
      );
    }
  }
}

function normalizeKeys(
  values: Record<string, unknown>,
): Partial<Record<BulkColumn, unknown>> {
  const normalized:
    Partial<Record<BulkColumn, unknown>> = {};

  for (const [key, value] of Object.entries(values)) {
    const column = normalizeHeader(key);

    if (
      (BULK_COLUMNS as readonly string[])
        .includes(column)
    ) {
      normalized[column as BulkColumn] = value;
    }
  }

  return normalized;
}

function toText(value: unknown): string {
  if (
    value === null ||
    value === undefined
  ) {
    return '';
  }

  return String(value).trim();
}

function removeAccents(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '');
}
