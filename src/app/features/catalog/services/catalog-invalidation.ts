import {
  Injectable,
  signal,
} from '@angular/core';

/**
 * Marca central de "catálogo desactualizado".
 *
 * Ionic conserva CatalogPage en memoria al
 * navegar entre el modo vendedor y el modo
 * cliente, así que su lista no se vuelve a pedir
 * sola. Cada cambio de productos incrementa la
 * versión; el catálogo compara la versión que
 * cargó con la actual al volver a mostrarse.
 */
@Injectable({
  providedIn: 'root',
})
export class CatalogInvalidationService {
  private readonly versionSignal = signal(0);

  /** Aumenta con cada cambio de productos. */
  readonly version =
    this.versionSignal.asReadonly();

  invalidate(): void {
    this.versionSignal.update(
      (version) => version + 1,
    );
  }
}
