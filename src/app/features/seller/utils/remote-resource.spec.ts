import {
  HttpErrorResponse,
} from '@angular/common/http';
import {
  Subject,
  throwError,
} from 'rxjs';

import { RemoteResource } from './remote-resource';

describe('RemoteResource', () => {
  it('ignora una solicitud duplicada mientras la misma clave está en curso', () => {
    const resource = new RemoteResource<number>('Error');
    const source = vi.fn(() => new Subject<number>());

    resource.load('30', source);
    resource.load('30', source);

    expect(source).toHaveBeenCalledTimes(1);
    expect(resource.loading()).toBe(true);
  });

  it('cancela la solicitud obsoleta cuando cambia la clave', () => {
    const resource = new RemoteResource<string>('Error');
    const first = new Subject<string>();
    const second = new Subject<string>();

    resource.load('7', () => first);
    resource.load('90', () => second);

    expect(first.observed).toBe(false);

    first.next('respuesta de 7 días');
    expect(resource.data()).toBeNull();

    second.next('respuesta de 90 días');
    second.complete();
    expect(resource.data()).toBe('respuesta de 90 días');
    expect(resource.loading()).toBe(false);
  });

  it('descarta los datos de otra clave pero conserva los de la misma al recargar', () => {
    const resource = new RemoteResource<string>('Error');
    const first = new Subject<string>();

    resource.load('30', () => first);
    first.next('treinta');
    first.complete();

    resource.load('30', () => new Subject<string>());
    expect(resource.data()).toBe('treinta');

    resource.load('7', () => new Subject<string>());
    expect(resource.data()).toBeNull();
  });

  it('guarda el mensaje del API en caso de error y permite reintentar', () => {
    const resource = new RemoteResource<string>('No pudimos cargar');

    resource.load('30', () =>
      throwError(
        () =>
          new HttpErrorResponse({
            status: 500,
            error: { mensaje: 'Error interno' },
          }),
      ),
    );

    expect(resource.error()).toBe('Error interno');
    expect(resource.loading()).toBe(false);

    const retry = new Subject<string>();
    resource.load('30', () => retry);
    expect(resource.error()).toBeNull();
    retry.next('ok');
    expect(resource.data()).toBe('ok');
  });
});
