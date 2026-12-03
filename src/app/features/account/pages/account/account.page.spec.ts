import {
  ChangeDetectorRef,
  signal,
} from '@angular/core';
import {
  TestBed,
} from '@angular/core/testing';
import {
  Router,
} from '@angular/router';

import {
  AuthUser,
  UserRole,
} from '@features/auth/models/auth.models';
import {
  AuthService,
} from '@features/auth/services/auth';
import {
  AppModeService,
} from '@features/auth/services/app-mode';
import {
  CatalogInvalidationService,
} from '@features/catalog/services/catalog-invalidation';
import {
  UiToastService,
} from '@shared/services/ui-toast';

import { AccountPage } from './account.page';

describe('AccountPage (modo de navegación)', () => {
  let appMode: AppModeService;
  let invalidation: CatalogInvalidationService;
  let navigateByUrl: ReturnType<typeof vi.fn>;

  function createPage(rol: UserRole): AccountPage {
    const user = signal<AuthUser | null>({
      id: 1,
      nombres: 'Ana',
      apellidos: 'Pérez',
      correo: 'ana@example.com',
      rol,
    });

    return TestBed.runInInjectionContext(
      () =>
        new AccountPage(
          {
            user,
            isAuthenticated: () => true,
          } as unknown as AuthService,
          {
            navigateByUrl,
            url: '/vendedor/mi-cuenta',
          } as unknown as Router,
          {} as UiToastService,
          {
            markForCheck: () => undefined,
          } as ChangeDetectorRef,
        ),
    );
  }

  beforeEach(() => {
    localStorage.removeItem('gamarra-app-mode');
    navigateByUrl = vi.fn();

    TestBed.configureTestingModule({});
    appMode = TestBed.inject(AppModeService);
    invalidation = TestBed.inject(CatalogInvalidationService);
  });

  it('en modo vendedor ofrece ir al modo cliente', () => {
    appMode.setMode('VENDEDOR');

    expect(createPage('COMERCIANTE').panelAccess()).toEqual({
      title: 'Ir al modo cliente',
      description: 'Explora productos y tiendas de Gamarra',
    });
  });

  it('en modo cliente ofrece ir al panel de vendedor', () => {
    appMode.setMode('CLIENTE');

    expect(createPage('COMERCIANTE').panelAccess()).toEqual({
      title: 'Ir a mi panel de vendedor',
      description: 'Gestiona tus productos y tu tienda',
    });
  });

  it('abrir la cuenta no cambia el modo', () => {
    appMode.setMode('VENDEDOR');

    const page = createPage('COMERCIANTE');
    page.ionViewWillEnter = () => undefined;
    page.ionViewWillEnter();

    expect(appMode.mode()).toBe('VENDEDOR');
    expect(navigateByUrl).not.toHaveBeenCalled();
  });

  it('al pasar a cliente persiste el modo, invalida el catálogo y va a /catalogo', () => {
    appMode.setMode('VENDEDOR');
    const before = invalidation.version();

    createPage('COMERCIANTE').goToPanel();

    expect(appMode.mode()).toBe('CLIENTE');
    expect(localStorage.getItem('gamarra-app-mode')).toBe('CLIENTE');
    expect(invalidation.version()).toBe(before + 1);
    expect(navigateByUrl).toHaveBeenCalledWith('/catalogo');
  });

  it('al pasar a vendedor va a /vendedor/inicio', () => {
    appMode.setMode('CLIENTE');

    createPage('COMERCIANTE').goToPanel();

    expect(appMode.mode()).toBe('VENDEDOR');
    expect(navigateByUrl).toHaveBeenCalledWith('/vendedor/inicio');
  });

  it('un cliente no tiene opción de cambio de modo', () => {
    expect(createPage('CLIENTE').panelAccess()).toBeNull();
  });
});
