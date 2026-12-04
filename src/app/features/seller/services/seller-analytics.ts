import {
  HttpClient,
  HttpParams,
} from '@angular/common/http';
import {
  inject,
  Injectable,
} from '@angular/core';
import {
  Observable,
} from 'rxjs';

import { environment } from '@environments/environment';
import {
  AnalyticsGrouping,
  AnalyticsProductsQuery,
  SellerAnalyticsProducts,
  SellerAnalyticsSeries,
  SellerAnalyticsSummary,
} from '@features/seller/models/seller-analytics.models';

/**
 * Analítica histórica del comerciante
 * autenticado. El API identifica al vendedor
 * por el JWT (lo agrega el authInterceptor);
 * nunca se envía un id de usuario o tienda.
 */
@Injectable({
  providedIn: 'root',
})
export class SellerAnalyticsService {
  private readonly http =
    inject(HttpClient);

  private readonly baseUrl =
    `${environment.apiUrl}/vendedor/analitica`;

  getSummary(
    dias: number,
  ): Observable<SellerAnalyticsSummary> {
    return this.http.get<SellerAnalyticsSummary>(
      `${this.baseUrl}/resumen`,
      {
        params: new HttpParams()
          .set('dias', dias),
      },
    );
  }

  getSeries(
    dias: number,
    agrupacion: AnalyticsGrouping,
  ): Observable<SellerAnalyticsSeries> {
    return this.http.get<SellerAnalyticsSeries>(
      `${this.baseUrl}/serie`,
      {
        params: new HttpParams()
          .set('dias', dias)
          .set('agrupacion', agrupacion),
      },
    );
  }

  getProducts(
    query: AnalyticsProductsQuery,
  ): Observable<SellerAnalyticsProducts> {
    return this.http.get<SellerAnalyticsProducts>(
      `${this.baseUrl}/productos`,
      {
        params: new HttpParams()
          .set('dias', query.dias)
          .set('page', query.page)
          .set('limit', query.limit)
          .set('orden', query.orden)
          .set('direccion', query.direccion),
      },
    );
  }
}
