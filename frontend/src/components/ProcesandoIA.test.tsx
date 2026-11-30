import { render, screen } from '@testing-library/react-native';
import { ThemeProvider } from '../../theme/ThemeProvider';
import { ProcesandoIA } from './ProcesandoIA';

const renderProcesando = (audioSubido: boolean) =>
  render(
    <ThemeProvider initialPreference="light">
      <ProcesandoIA titulo="Junta de diciembre" metadatos="30 noviembre 2026 · 1 min" audioSubido={audioSubido} transcripcion={undefined} />
    </ThemeProvider>,
  );

describe('ProcesandoIA', () => {
  it('mientras se sube el audio pide no cerrar la pantalla', async () => {
    await renderProcesando(false);

    expect(screen.getByText('Preparando el acta')).toBeOnTheScreen();
    expect(screen.getByText('No cierres esta pantalla hasta que se suba el audio.')).toBeOnTheScreen();
    expect(screen.queryByText(/Puedes salir de esta pantalla/)).toBeNull();
  });

  it('con el audio subido avisa de que se puede salir', async () => {
    await renderProcesando(true);

    expect(screen.getByText('Puedes salir de esta pantalla. Te avisaremos cuando el acta esté lista.')).toBeOnTheScreen();
    expect(screen.queryByText(/No cierres esta pantalla/)).toBeNull();
  });
});
