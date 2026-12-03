import {
  Injectable,
  signal,
} from '@angular/core';

export type AppMode =
  | 'CLIENTE'
  | 'VENDEDOR';

const STORAGE_KEY = 'gamarra-app-mode';

/**
 * Modo de navegación activo de un comerciante:
 * comprar como cliente o gestionar su tienda.
 *
 * Es la fuente de verdad del modo y solo cambia
 * con `setMode`, cuando el usuario elige la
 * opción explícita. No modifica el rol ni los
 * permisos; las rutas siguen protegidas por
 * `roleGuard`.
 */
@Injectable({
  providedIn: 'root',
})
export class AppModeService {
  private readonly modeSignal =
    signal<AppMode>(this.loadMode());

  readonly mode = this.modeSignal.asReadonly();

  setMode(mode: AppMode): void {
    this.modeSignal.set(mode);

    try {
      localStorage.setItem(STORAGE_KEY, mode);
    } catch {
      /* Sin almacenamiento: el modo vive en memoria. */
    }
  }

  /** Al cerrar sesión se vuelve al modo por defecto. */
  clear(): void {
    this.modeSignal.set('VENDEDOR');
    localStorage.removeItem(STORAGE_KEY);
  }

  /**
   * Por defecto un comerciante entra como
   * vendedor, igual que al iniciar sesión.
   */
  private loadMode(): AppMode {
    const stored =
      localStorage.getItem(STORAGE_KEY);

    return stored === 'CLIENTE'
      ? 'CLIENTE'
      : 'VENDEDOR';
  }
}
