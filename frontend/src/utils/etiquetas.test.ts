import { alternarSeleccion, errorNombreEtiqueta, etiquetasDe, LONGITUD_MAXIMA_ETIQUETA } from './etiquetas';
import type { Etiqueta } from '../types';

const junta: Etiqueta = { id: 'e1', nombre: 'Junta' };
const finanzas: Etiqueta = { id: 'e2', nombre: 'Finanzas' };

describe('errorNombreEtiqueta', () => {
  it('acepta un nombre nuevo', () => {
    expect(errorNombreEtiqueta('Asamblea', [junta])).toBeNull();
  });

  it('rechaza vacío o solo espacios', () => {
    expect(errorNombreEtiqueta('   ', [])).not.toBeNull();
  });

  it('rechaza pasar del máximo y acepta justo el máximo', () => {
    expect(errorNombreEtiqueta('a'.repeat(LONGITUD_MAXIMA_ETIQUETA), [])).toBeNull();
    expect(errorNombreEtiqueta('a'.repeat(LONGITUD_MAXIMA_ETIQUETA + 1), [])).not.toBeNull();
  });

  it('detecta duplicados sin distinguir mayúsculas ni espacios de borde', () => {
    expect(errorNombreEtiqueta('  JUNTA ', [junta])).toMatch(/Ya tienes/);
  });

  it('al renombrar, una etiqueta no choca consigo misma pero sí con otra', () => {
    expect(errorNombreEtiqueta('JUNTA', [junta, finanzas], junta.id)).toBeNull();
    expect(errorNombreEtiqueta('finanzas', [junta, finanzas], junta.id)).toMatch(/Ya tienes/);
  });
});

describe('etiquetasDe', () => {
  it('devuelve las del catálogo en su orden e ignora ids borrados', () => {
    expect(etiquetasDe(['e2', 'borrada', 'e1'], [junta, finanzas])).toEqual([junta, finanzas]);
  });

  it('sin ids devuelve vacío', () => {
    expect(etiquetasDe(undefined, [junta])).toEqual([]);
    expect(etiquetasDe([], [junta])).toEqual([]);
  });
});

describe('alternarSeleccion', () => {
  it('añade si no está y quita si está, sin duplicar', () => {
    expect(alternarSeleccion(['a'], 'b')).toEqual(['a', 'b']);
    expect(alternarSeleccion(['a', 'b'], 'a')).toEqual(['b']);
  });
});
