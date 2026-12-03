import {
  ChangeDetectorRef,
  Component,
  computed,
  inject,
} from '@angular/core';
import { Router } from '@angular/router';
import {
  IonContent,
  IonIcon,
} from '@ionic/angular';
import { finalize } from 'rxjs';
import { addIcons } from 'ionicons';
import {
  gridOutline,
  helpCircleOutline,
  logInOutline,
  logOutOutline,
  notificationsOutline,
  personCircleOutline,
  refreshOutline,
  settingsOutline,
} from 'ionicons/icons';

import { getHomeUrlForRole } from '@features/auth/guards/role.guard';
import { AuthService } from '@features/auth/services/auth';
import { AppModeService } from '@features/auth/services/app-mode';
import { CatalogInvalidationService } from '@features/catalog/services/catalog-invalidation';
import { UiToastService } from '@shared/services/ui-toast';

@Component({
  selector: 'app-account',
  templateUrl: './account.page.html',
  styleUrls: ['./account.page.scss'],
  imports: [
    IonContent,
    IonIcon,
  ],
})
export class AccountPage {
  readonly user =
    this.authService.user;

  readonly isAuthenticated =
    this.authService.isAuthenticated;

  loggingOut = false;

  private readonly appMode =
    inject(AppModeService);

  private readonly catalogInvalidation =
    inject(CatalogInvalidationService);

  /**
   * La opción depende del modo activo (no de la
   * ruta): abrir esta pantalla nunca lo cambia.
   */
  readonly panelAccess = computed(() => {
    switch (this.user()?.rol) {
      case 'COMERCIANTE':
        return this.appMode.mode() === 'VENDEDOR'
          ? {
            title: 'Ir al modo cliente',
            description:
              'Explora productos y tiendas de Gamarra',
          }
          : {
            title: 'Ir a mi panel de vendedor',
            description:
              'Gestiona tus productos y tu tienda',
          };

      case 'ADMINISTRADOR':
        return {
          title: 'Ir al panel de administración',
          description:
            'Consulta el análisis predictivo',
        };

      default:
        return null;
    }
  });

  constructor(
    private readonly authService: AuthService,
    private readonly router: Router,
    private readonly uiToast: UiToastService,
    private readonly changeDetectorRef:
      ChangeDetectorRef,
  ) {
    addIcons({
      gridOutline,
      helpCircleOutline,
      logInOutline,
      logOutOutline,
      notificationsOutline,
      personCircleOutline,
      refreshOutline,
      settingsOutline,
    });
  }

  showVisualSearchTutorial(): void {
    localStorage.removeItem(
      'visual-search-tutorial-seen',
    );

    void this.uiToast.success(
      'El tutorial se mostrará nuevamente',
    );

    void this.router.navigate([
      '/catalogo',
    ]);
  }

  showComingSoon(
    feature: string,
  ): void {
    void this.uiToast.info(
      `${feature} estará disponible próximamente`,
    );
  }

  /**
   * Único punto donde un comerciante cambia de
   * modo desde su cuenta. Solo cambia el modo de
   * navegación; el rol y los permisos no se tocan.
   */
  goToPanel(): void {
    if (this.user()?.rol !== 'COMERCIANTE') {
      void this.router.navigateByUrl(
        getHomeUrlForRole(this.user()?.rol),
      );

      return;
    }

    if (this.appMode.mode() === 'VENDEDOR') {
      this.appMode.setMode('CLIENTE');

      // El catálogo puede seguir en memoria con
      // datos anteriores: se recarga al mostrarse.
      this.catalogInvalidation.invalidate();

      void this.router.navigateByUrl('/catalogo');

      return;
    }

    this.appMode.setMode('VENDEDOR');

    void this.router.navigateByUrl(
      '/vendedor/inicio',
    );
  }

  goToLogin(): void {
    void this.router.navigate([
      '/login',
    ]);
  }

  logout(): void {
    if (this.loggingOut) {
      return;
    }

    this.loggingOut = true;

    this.authService
      .logout()
      .pipe(
        finalize(() => {
          this.loggingOut = false;

          this.changeDetectorRef
            .markForCheck();
        }),
      )
      .subscribe({
        next: () => {
          void this.uiToast.success(
            'Sesión cerrada correctamente',
          );

          this.leaveSellerArea();
        },
        error: () => {
          /*
           * Aunque el API no esté disponible,
           * cerramos la sesión local para no
           * dejar al usuario atrapado.
           */
          this.authService.clearSession();

          void this.uiToast.warning(
            'La sesión se cerró en este dispositivo',
          );

          this.leaveSellerArea();
        },
      });
  }

  /**
   * Sin sesión no se puede seguir dentro del
   * panel del vendedor (/vendedor/mi-cuenta): se
   * vuelve al catálogo público, que no exige
   * sesión.
   */
  private leaveSellerArea(): void {
    if (this.router.url.startsWith('/vendedor')) {
      void this.router.navigateByUrl(
        '/catalogo',
        {
          replaceUrl: true,
        },
      );
    }
  }

  getRoleLabel(): string {
    const role = this.user()?.rol;

    switch (role) {
      case 'ADMINISTRADOR':
        return 'Administrador';

      case 'COMERCIANTE':
        return 'Comerciante';

      case 'CLIENTE':
        return 'Cliente';

      default:
        return '';
    }
  }

  ionViewWillEnter(): void {
    if (!this.authService.isAuthenticated()) {
      return;
    }

    this.authService
      .getProfile()
      .subscribe({
        error: () => {
          this.authService.clearSession();

          void this.uiToast.warning(
            'Tu sesión expiró. Inicia sesión nuevamente.',
          );

          this.leaveSellerArea();

          this.changeDetectorRef.markForCheck();
        },
      });
  }

}