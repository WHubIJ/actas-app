package com.actasapp.backend.compartir.puertos.entrada;

/**
 * Borra los enlaces ya caducados. Dejan de servirse a las 24h, pero su
 * contenido (el acta completa) seguiría en la BD: minimización de datos del
 * RGPD (docs/05-Legal/inventario-datos-personales.md).
 */
public interface LimpiarEnlacesCaducadosUseCase {

    /** Devuelve cuántos enlaces borró. */
    int limpiarCaducados();
}
