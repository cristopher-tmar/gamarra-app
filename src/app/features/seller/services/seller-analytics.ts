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
import {
  ForecastsQuery,
  ProductForecastDetail,
  SellerForecasts,
  SellerRecommendations,
} from '@features/seller/models/seller-forecast.models';

/** Días completos de historial que usa la proyección. */
export const FORECAST_HISTORY_DAYS = 56;

/** Por ahora el API solo admite 7 días. */
export const FORECAST_HORIZON_DAYS = 7;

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

  /** Proyección de 7 días con los últimos 56 días completos. */
  getForecasts(
    query: ForecastsQuery,
  ): Observable<SellerForecasts> {
    let params = new HttpParams()
      .set('diasHistorico', FORECAST_HISTORY_DAYS)
      .set('horizonte', FORECAST_HORIZON_DAYS)
      .set('page', query.page)
      .set('limit', query.limit);

    if (query.tendencia) {
      params = params.set('tendencia', query.tendencia);
    }

    return this.http.get<SellerForecasts>(
      `${this.baseUrl}/predicciones`,
      { params },
    );
  }

  getProductForecast(
    productId: number,
  ): Observable<ProductForecastDetail> {
    return this.http.get<ProductForecastDetail>(
      `${this.baseUrl}/predicciones/${productId}`,
      {
        params: new HttpParams()
          .set('diasHistorico', FORECAST_HISTORY_DAYS)
          .set('horizonte', FORECAST_HORIZON_DAYS),
      },
    );
  }

  getRecommendations(
    limit: number,
  ): Observable<SellerRecommendations> {
    return this.http.get<SellerRecommendations>(
      `${this.baseUrl}/recomendaciones`,
      {
        params: new HttpParams()
          .set('diasHistorico', FORECAST_HISTORY_DAYS)
          .set('horizonte', FORECAST_HORIZON_DAYS)
          .set('limit', limit),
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
