import {
  utils,
  write,
} from 'xlsx';

import {
  BULK_COLUMNS,
  parseBulkRecords,
  readSpreadsheet,
  toBulkRequestItem,
} from './product-bulk-parser';

const validRow = {
  codigo: 'pol-101',
  nombre: 'Polo oversize negro',
  categoria: 'Polos',
  precio: 49.9,
  stock: 12,
  descripcion: '',
  marca: 'Topitop',
  material: '',
  tallas: 'S, M, ,L',
  colores: 'Negro',
  estado: '',
};

describe('product-bulk-parser', () => {
  it('normaliza una fila válida y arma la solicitud del API', () => {
    const { rows, missingColumns } =
      parseBulkRecords([
        { fila: 2, values: validRow },
      ]);

    expect(missingColumns).toEqual([]);
    expect(rows[0].errores).toEqual([]);
    expect(rows[0].codigo).toBe('POL-101');
    expect(rows[0].estado).toBe(true);

    expect(toBulkRequestItem(rows[0], 7)).toEqual({
      fila: 2,
      tiendaId: 7,
      codigo: 'POL-101',
      nombre: 'Polo oversize negro',
      categoria: 'Polos',
      descripcion: undefined,
      precio: 49.9,
      stock: 12,
      atributos: {
        marca: 'Topitop',
        tallas: ['S', 'M', 'L'],
        colores: ['Negro'],
      },
      estado: true,
    });
  });

  it('acepta los valores de estado admitidos', () => {
    const values = [
      ['true', true],
      ['1', true],
      ['Sí', true],
      ['si', true],
      ['Activo', true],
      ['false', false],
      ['0', false],
      ['NO', false],
      ['inactivo', false],
    ] as const;

    const { rows } = parseBulkRecords(
      values.map(([estado], index) => ({
        fila: index + 2,
        values: {
          ...validRow,
          codigo: `C-${index}`,
          estado,
        },
      })),
    );

    expect(rows.map((row) => row.estado)).toEqual(
      values.map(([, expected]) => expected),
    );
    expect(
      rows.every((row) => !row.errores.length),
    ).toBe(true);
  });

  it('reporta errores por fila y códigos repetidos', () => {
    const { rows } = parseBulkRecords([
      { fila: 2, values: validRow },
      { fila: 3, values: { ...validRow, codigo: 'POL-101' } },
      {
        fila: 4,
        values: {
          ...validRow,
          codigo: 'POL-102',
          nombre: '',
          precio: 'abc',
          stock: '2.5',
          estado: 'quizás',
        },
      },
      {
        fila: 5,
        values: {
          ...validRow,
          codigo: 'POL-103',
          precio: 'S/ 59,90',
          stock: '-1',
        },
      },
    ]);

    expect(rows[1].errores).toEqual([
      'El código POL-101 está repetido en el archivo (fila 2)',
    ]);
    expect(rows[2].errores).toEqual([
      'El nombre es obligatorio',
      'El precio debe ser un número',
      'El stock debe ser un número entero',
      'El estado debe ser true, false, 1, 0, sí, no, activo o inactivo',
    ]);
    expect(rows[3].precio).toBe(59.9);
    expect(rows[3].errores).toEqual([
      'El stock no puede ser menor que 0',
    ]);
  });

  it('detecta columnas obligatorias faltantes e ignora tildes y mayúsculas en cabeceras', () => {
    const { rows, missingColumns } =
      parseBulkRecords([
        {
          fila: 2,
          values: {
            Código: 'A-1',
            Nombre: 'Polo',
            Categoría: 'Polos',
            Precio: 10,
          },
        },
      ]);

    expect(missingColumns).toEqual(['stock']);
    expect(rows[0].codigo).toBe('A-1');
    expect(rows[0].categoria).toBe('Polos');
  });

  it('lee la primera hoja de un archivo .xlsx', async () => {
    const workbook = utils.book_new();

    utils.book_append_sheet(
      workbook,
      utils.aoa_to_sheet([
        [...BULK_COLUMNS],
        ['XL-1', 'Casaca jean', 'Casacas', 129.9, 3, '', 'Denimlab', 'Jean', 'M, L', 'Azul', 0],
      ]),
      'Productos',
    );

    const buffer = write(workbook, {
      type: 'array',
      bookType: 'xlsx',
    }) as ArrayBuffer;

    const records = await readSpreadsheet(
      new File([buffer], 'productos.xlsx'),
    );

    const { rows } = parseBulkRecords(records);

    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({
      fila: 2,
      codigo: 'XL-1',
      precio: 129.9,
      stock: 3,
      estado: false,
      errores: [],
    });
  });

  it('lee un CSV separado por punto y coma conservando el número de fila', async () => {
    const csv = [
      'codigo;nombre;categoria;precio;stock;tallas;estado',
      'POL-001;Polo básico;Polos;39.90;5;"S, M";sí',
      ';;;;;;',
      '001;Polo dos;Polos;10;1;;no',
    ].join('\n');

    const records = await readSpreadsheet(
      new File([csv], 'productos.csv', {
        type: 'text/csv',
      }),
    );

    expect(records.map((record) => record.fila)).toEqual([2, 4]);

    const { rows } = parseBulkRecords(records);

    expect(rows[0].nombre).toBe('Polo básico');
    expect(rows[0].tallas).toBe('S, M');
    expect(rows[0].precio).toBe(39.9);
    expect(rows[1].codigo).toBe('001');
    expect(rows[1].estado).toBe(false);
  });
});
