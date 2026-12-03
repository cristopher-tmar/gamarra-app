import {
  Component,
} from '@angular/core';
import {
  IonContent,
  IonIcon,
} from '@ionic/angular';
import {
  addIcons,
} from 'ionicons';
import {
  barChartOutline,
} from 'ionicons/icons';

/**
 * Dashboard del vendedor.
 *
 * Temporalmente sin datos: el resumen global de
 * /predicciones/resumen es exclusivo del
 * administrador y la analítica por tienda se
 * conectará en la etapa B. No se muestran cifras
 * simuladas ni datos de otros vendedores.
 */
@Component({
  selector: 'app-seller-dashboard',
  templateUrl:
    './seller-dashboard.page.html',
  styleUrls: [
    './seller-dashboard.page.scss',
  ],
  imports: [
    IonContent,
    IonIcon,
  ],
})
export class SellerDashboardPage {
  constructor() {
    addIcons({
      barChartOutline,
    });
  }
}
