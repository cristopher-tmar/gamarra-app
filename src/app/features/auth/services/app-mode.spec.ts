import { AppModeService } from './app-mode';

describe('AppModeService', () => {
  beforeEach(() => {
    localStorage.removeItem('gamarra-app-mode');
  });

  it('por defecto el comerciante está en modo vendedor', () => {
    expect(new AppModeService().mode()).toBe('VENDEDOR');
  });

  it('persiste el modo elegido en localStorage', () => {
    new AppModeService().setMode('CLIENTE');

    expect(localStorage.getItem('gamarra-app-mode')).toBe('CLIENTE');
    // Una nueva instancia (recarga) lo conserva.
    expect(new AppModeService().mode()).toBe('CLIENTE');
  });

  it('al limpiar (cierre de sesión) vuelve al valor por defecto', () => {
    const service = new AppModeService();
    service.setMode('CLIENTE');

    service.clear();

    expect(service.mode()).toBe('VENDEDOR');
    expect(localStorage.getItem('gamarra-app-mode')).toBeNull();
  });
});
