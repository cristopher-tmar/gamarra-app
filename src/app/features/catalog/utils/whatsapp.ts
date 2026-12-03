import {
  ProductDetail,
} from '@features/catalog/models/catalog.models';

/**
 * Normaliza el teléfono de una tienda para
 * WhatsApp (formato internacional sin "+").
 *
 * Reglas (Perú):
 *  - Se quitan espacios, guiones, paréntesis,
 *    puntos y el "+".
 *  - 9 dígitos que empiezan con 9 (celular):
 *    se antepone el código de país 51.
 *  - 11 dígitos que empiezan con 519: ya incluye
 *    el código de país.
 *  - Cualquier otro valor es inválido: no se
 *    inventa ni se completa un número.
 */
export function normalizeWhatsappPhone(
  phone: string | null | undefined,
): string | null {
  if (!phone) {
    return null;
  }

  const trimmed = phone.trim();

  // Solo se aceptan los separadores habituales.
  if (!/^[\d\s\-().+]+$/.test(trimmed)) {
    return null;
  }

  const digits = trimmed.replace(/\D/g, '');

  if (/^9\d{8}$/.test(digits)) {
    return `51${digits}`;
  }

  if (/^519\d{8}$/.test(digits)) {
    return digits;
  }

  return null;
}

/**
 * URL de WhatsApp con el teléfono real de la
 * tienda dueña del producto, o `null` si la
 * tienda no tiene un número válido.
 */
export function getProductWhatsappUrl(
  product: Pick<ProductDetail, 'nombre' | 'tienda'>,
): string | null {
  const phone = normalizeWhatsappPhone(
    product.tienda.telefono,
  );

  if (!phone) {
    return null;
  }

  const message =
    `Hola, vi el producto "${product.nombre}" ` +
    'en Gamarra App. ¿Podrían darme más información?';

  return (
    `https://wa.me/${phone}` +
    `?text=${encodeURIComponent(message)}`
  );
}
