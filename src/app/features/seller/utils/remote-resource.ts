import {
  signal,
} from '@angular/core';
import {
  Observable,
  Subscription,
} from 'rxjs';

import {
  getApiErrorMessage,
} from '@features/seller/services/seller-products';

/**
 * Estado de una sección que se carga desde el
 * API (carga, datos, error).
 *
 * - Una solicitud con la misma clave que la que
 *   ya está en curso se ignora (evita llamadas
 *   duplicadas).
 * - Una solicitud con otra clave cancela la
 *   anterior: si el usuario cambia rápido de
 *   periodo, la respuesta obsoleta nunca pisa a
 *   la nueva.
 * - Al cambiar de clave se descartan los datos
 *   previos, para no mostrar cifras de otro
 *   periodo mientras carga el nuevo.
 */
export class RemoteResource<T> {
  readonly data =
    signal<T | null>(null);

  readonly loading =
    signal(false);

  readonly error =
    signal<string | null>(null);

  private subscription:
    Subscription | null = null;

  private inFlightKey:
    string | null = null;

  private loadedKey:
    string | null = null;

  constructor(
    private readonly errorFallback: string,
  ) {}

  load(
    key: string,
    source: () => Observable<T>,
  ): void {
    if (
      this.loading() &&
      this.inFlightKey === key
    ) {
      return;
    }

    this.subscription?.unsubscribe();

    if (this.loadedKey !== key) {
      this.data.set(null);
    }

    this.inFlightKey = key;
    this.loading.set(true);
    this.error.set(null);

    this.subscription = source().subscribe({
      next: (value) => {
        this.data.set(value);
        this.loadedKey = key;
      },
      error: (error: unknown) => {
        this.error.set(
          getApiErrorMessage(
            error,
            this.errorFallback,
          ),
        );
        this.finish();
      },
      complete: () => {
        this.finish();
      },
    });
  }

  /** Cancela la solicitud en curso, si existe. */
  cancel(): void {
    this.subscription?.unsubscribe();
    this.subscription = null;
    this.finish();
  }

  private finish(): void {
    this.inFlightKey = null;
    this.loading.set(false);
  }
}
