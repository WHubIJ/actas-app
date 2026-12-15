package com.actasapp.backend.etiquetas.domain;

import org.junit.jupiter.api.Test;

import java.util.UUID;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;

class EtiquetaTest {

    private static Etiqueta etiqueta(String nombre) {
        return new Etiqueta(UUID.randomUUID(), UUID.randomUUID(), nombre);
    }

    @Test
    void guardaElNombreSinEspaciosDeBorde() {
        assertEquals("Junta directiva", etiqueta("  Junta directiva ").getNombre());
    }

    @Test
    void noAdmiteNombreVacioNiNulo() {
        assertThrows(IllegalArgumentException.class, () -> etiqueta("   "));
        assertThrows(IllegalArgumentException.class, () -> etiqueta(null));
    }

    @Test
    void admiteExactamenteElMaximoYRechazaUnCaracterMas() {
        assertEquals(Etiqueta.NOMBRE_MAXIMO, etiqueta("a".repeat(Etiqueta.NOMBRE_MAXIMO)).getNombre().length());
        assertThrows(IllegalArgumentException.class, () -> etiqueta("a".repeat(Etiqueta.NOMBRE_MAXIMO + 1)));
    }

    @Test
    void noSePuedeCrearSinUsuarioDueno() {
        assertThrows(IllegalArgumentException.class, () -> new Etiqueta(UUID.randomUUID(), null, "Junta"));
    }

    @Test
    void renombrarAplicaLasMismasReglas() {
        Etiqueta etiqueta = etiqueta("Junta");

        etiqueta.renombrar(" Asamblea ");

        assertEquals("Asamblea", etiqueta.getNombre());
        assertThrows(IllegalArgumentException.class, () -> etiqueta.renombrar(""));
        assertEquals("Asamblea", etiqueta.getNombre());
    }

    @Test
    void laClaveDeComparacionIgnoraMayusculasYEspaciosDeBorde() {
        assertEquals(Etiqueta.claveDeComparacion("Junta"), Etiqueta.claveDeComparacion("  JUNTA "));
    }
}
