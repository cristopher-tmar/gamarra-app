import {
  Component,
} from '@angular/core';
import {
  Router,
} from '@angular/router';
import {
  IonContent,
  IonIcon,
} from '@ionic/angular';
import {
  addIcons,
} from 'ionicons';
import {
  addOutline,
  alertCircleOutline,
  arrowForwardOutline,
  barChartOutline,
  cubeOutline,
  eyeOutline,
  gridOutline,
  logoWhatsapp,
  trendingUpOutline,
} from 'ionicons/icons';

import {
  getSellerProductStatus,
} from '@features/seller/models/seller-product.models';
import {
  SellerDemoStoreService,
} from '@features/seller/services/seller-demo-store';
import {
  UiEmptyStateComponent,
} from '@shared/components/ui-empty-state/ui-empty-state.component';

interface SellerMetric {
  label: string;
  value: string;
  detail: string;
  icon: string;
  variant:
    | 'primary'
    | 'success'
    | 'warning'
    | 'neutral';
}

interface SellerAlert {
  productName: string;
  message: string;
  level:
    | 'URGENTE'
    | 'REPONER'
    | 'OBSERVAR';
}

@Component({
  selector: 'app-seller-home',
  templateUrl:
    './seller-home.page.html',
  styleUrls: [
    './seller-home.page.scss',
  ],
  imports: [
    IonContent,
    IonIcon,
    UiEmptyStateComponent,
  ],
})
export class SellerHomePage {
  /**
   * Las métricas de inventario se calculan con los
   * productos del modo demo. Vistas y contactos son
   * cifras de referencia de la demostración.
   */
  get metrics(): SellerMetric[] {
    const products =
      this.demoStore.products();

    const counts =
      this.demoStore.statusCounts();

    const pendingAlerts =
      counts.STOCK_BAJO + counts.AGOTADO;

    return [
      {
        label: 'Productos activos',
        value: String(
          counts.ACTIVO + counts.STOCK_BAJO,
        ),
        detail:
          `${products.length} productos registrados`,
        icon: 'cube-outline',
        variant: 'primary',
      },
      {
        label: 'Vistas del catálogo',
        value: '418',
        detail:
          '+18% durante esta semana',
        icon: 'eye-outline',
        variant: 'success',
      },
      {
        label: 'Contactos por WhatsApp',
        value: '56',
        detail:
          '13 contactos esta semana',
        icon: 'logo-whatsapp',
        variant: 'success',
      },
      {
        label: 'Alertas pendientes',
        value: String(pendingAlerts),
        detail:
          counts.AGOTADO > 0
            ? `${counts.AGOTADO} requiere${counts.AGOTADO > 1 ? 'n' : ''} atención urgente`
            : 'Sin productos agotados',
        icon: 'alert-circle-outline',
        variant: 'warning',
      },
    ];
  }

  get alerts(): SellerAlert[] {
    return this.demoStore
      .products()
      .flatMap((product): SellerAlert[] => {
        const status =
          getSellerProductStatus(product);

        if (status === 'AGOTADO') {
          return [{
            productName: product.nombre,
            message:
              'Producto agotado. Repón stock para seguir vendiendo.',
            level: 'URGENTE',
          }];
        }

        if (status === 'STOCK_BAJO') {
          return [{
            productName: product.nombre,
            message:
              `Quedan ${product.stock} unidades. Se recomienda programar reposición.`,
            level: 'REPONER',
          }];
        }

        return [];
      });
  }

  /*
   * Etapa A: el ranking de "Productos con mayor
   * interés" venía del resumen global de
   * /predicciones (solo administrador). Se muestra
   * "Analítica en actualización" hasta la etapa B.
   */

  constructor(
    private readonly router:
      Router,
    private readonly demoStore:
      SellerDemoStoreService,
  ) {
    addIcons({
      addOutline,
      alertCircleOutline,
      arrowForwardOutline,
      barChartOutline,
      cubeOutline,
      eyeOutline,
      gridOutline,
      logoWhatsapp,
      trendingUpOutline,
    });
  }

  goToProducts(): void {
    void this.router.navigate([
      '/vendedor/productos',
    ]);
  }

  createProduct(): void {
    void this.router.navigate([
      '/vendedor/productos/nuevo',
    ]);
  }

  goToDashboard(): void {
    void this.router.navigate([
      '/vendedor/dashboard',
    ]);
  }

  goToAlerts(): void {
    void this.router.navigate(
      [
        '/vendedor/productos',
      ],
      {
        queryParams: {
          estado: 'STOCK_BAJO',
        },
      },
    );
  }

}
