import {
  ProductDetail,
} from '@features/catalog/models/catalog.models';

import {
  getProductWhatsappUrl,
  normalizeWhatsappPhone,
} from './whatsapp';

function product(
  nombre: string,
  telefono: string | null,
): Pick<ProductDetail, 'nombre' | 'tienda'> {
  return {
    nombre,
    tienda: {
      telefono,
    } as ProductDetail['tienda'],
  };
}

describe('normalizeWhatsappPhone', () => {
  it.each([
    ['987654321', '51987654321', 'número peruano de nueve dígitos'],
    ['+51987654321', '51987654321', 'número con +51'],
    ['+51 987 654 321', '51987654321', '+51 con espacios'],
    ['987-654-321', '51987654321', 'con guiones'],
    ['(+51) 987 654-321', '51987654321', 'con paréntesis, espacios y guiones'],
    ['51987654321', '51987654321', 'ya incluye el código de país'],
  ])('%s → %s (%s)', (input, expected) => {
    expect(normalizeWhatsappPhone(input)).toBe(expected);
  });

  it.each([
    [null, 'tienda sin número'],
    [undefined, 'tienda sin número'],
    ['', 'cadena vacía'],
    ['12345', 'demasiado corto'],
    ['014567890', 'fijo de Lima, no es celular'],
    ['887654321', 'nueve dígitos que no empiezan con 9'],
    ['5298765432100', 'demasiado largo'],
    ['98765abcd', 'contiene letras'],
  ])('%s → null (%s)', (input, _motivo) => {
    expect(normalizeWhatsappPhone(input)).toBeNull();
  });
});

describe('getProductWhatsappUrl', () => {
  it('usa el teléfono real de la tienda dueña de cada producto', () => {
    const tiendaA = getProductWhatsappUrl(
      product('Polo A', '999 888 777'),
    );
    const tiendaB = getProductWhatsappUrl(
      product('Casaca B', '988-777-666'),
    );

    expect(tiendaA).toMatch(/^https:\/\/wa\.me\/51999888777\?text=/);
    expect(tiendaB).toMatch(/^https:\/\/wa\.me\/51988777666\?text=/);
    expect(decodeURIComponent(tiendaA!)).toContain('"Polo A"');
    // Nunca el número fijo anterior.
    expect(tiendaA).not.toContain('51949281434');
  });

  it('no arma URL si la tienda no tiene un número válido', () => {
    expect(getProductWhatsappUrl(product('Polo', null))).toBeNull();
    expect(getProductWhatsappUrl(product('Polo', '123'))).toBeNull();
  });
});
