import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { SelectorEtiquetas } from './SelectorEtiquetas';
import { ThemeProvider } from '../../theme/ThemeProvider';
import { ErrorApi } from '../services/api';

const mockCrear = jest.fn();
let mockEtiquetas = [
  { id: 'e1', nombre: 'Junta' },
  { id: 'e2', nombre: 'Finanzas' },
];

jest.mock('../services/useEtiquetas', () => ({
  useEtiquetas: () => ({ etiquetas: mockEtiquetas, crear: mockCrear }),
}));

async function pintar(seleccion: string[], onCambiar = jest.fn()) {
  await render(
    <ThemeProvider initialPreference="light">
      <SelectorEtiquetas seleccion={seleccion} onCambiar={onCambiar} />
    </ThemeProvider>,
  );
  return onCambiar;
}

beforeEach(() => {
  mockCrear.mockReset();
  mockEtiquetas = [
    { id: 'e1', nombre: 'Junta' },
    { id: 'e2', nombre: 'Finanzas' },
  ];
});

describe('SelectorEtiquetas', () => {
  it('marca las seleccionadas y alterna al pulsar', async () => {
    const onCambiar = await pintar(['e1']);

    expect(screen.getByRole('checkbox', { name: 'Junta' })).toBeChecked();
    expect(screen.getByRole('checkbox', { name: 'Finanzas' })).not.toBeChecked();

    await fireEvent.press(screen.getByRole('checkbox', { name: 'Finanzas' }));
    expect(onCambiar).toHaveBeenCalledWith(['e1', 'e2']);

    await fireEvent.press(screen.getByRole('checkbox', { name: 'Junta' }));
    expect(onCambiar).toHaveBeenCalledWith([]);
  });

  it('crea una etiqueta nueva y la deja marcada', async () => {
    mockCrear.mockResolvedValue({ id: 'e3', nombre: 'Asamblea' });
    const onCambiar = await pintar(['e1']);

    await fireEvent.changeText(screen.getByPlaceholderText('Nueva etiqueta'), 'Asamblea');
    await fireEvent(screen.getByPlaceholderText('Nueva etiqueta'), 'submitEditing');

    await waitFor(() => expect(onCambiar).toHaveBeenCalledWith(['e1', 'e3']));
    expect(mockCrear).toHaveBeenCalledWith('Asamblea');
  });

  it('no llama al backend con un nombre repetido y avisa', async () => {
    await pintar([]);

    await fireEvent.changeText(screen.getByPlaceholderText('Nueva etiqueta'), ' junta ');
    await fireEvent(screen.getByPlaceholderText('Nueva etiqueta'), 'submitEditing');

    expect(await screen.findByText(/Ya tienes una etiqueta/)).toBeTruthy();
    expect(mockCrear).not.toHaveBeenCalled();
  });

  it('enseña el mensaje del backend si rechaza el nombre', async () => {
    mockCrear.mockRejectedValue(new ErrorApi('ESTADO_INVALIDO', 'Ya tienes una etiqueta llamada "Nueva"'));
    const onCambiar = await pintar([]);

    await fireEvent.changeText(screen.getByPlaceholderText('Nueva etiqueta'), 'Nueva');
    await fireEvent(screen.getByPlaceholderText('Nueva etiqueta'), 'submitEditing');

    expect(await screen.findByText('Ya tienes una etiqueta llamada "Nueva"')).toBeTruthy();
    expect(onCambiar).not.toHaveBeenCalled();
  });
});
