package com.actasapp.backend.resumen.domain;

import org.junit.jupiter.api.Test;

import java.nio.charset.StandardCharsets;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;

/**
 * Tests de la regla de negocio de Resumen. Dominio puro: sin Spring, sin JPA,
 * sin @SpringBootTest.
 */
class ResumenTest {

    @Test
    void seCreaConLosDatosDados() {
        UUID id = UUID.randomUUID();
        UUID reunionId = UUID.randomUUID();
        byte[] contenido = "resumen en markdown".getBytes(StandardCharsets.UTF_8);

        Resumen r = new Resumen(id, reunionId, PlantillaResumen.RESUMEN_EJECUTIVO, FormatoArchivo.MARKDOWN, contenido);

        assertEquals(id, r.getId());
        assertEquals(reunionId, r.getReunionId());
        assertEquals(PlantillaResumen.RESUMEN_EJECUTIVO, r.getPlantilla());
        assertEquals(FormatoArchivo.MARKDOWN, r.getFormato());
        assertArrayEquals(contenido, r.getContenido());
    }

    @Test
    void noSePuedeCrearConContenidoVacio() {
        assertThrows(IllegalArgumentException.class, () -> new Resumen(
                UUID.randomUUID(), UUID.randomUUID(),
                PlantillaResumen.RESUMEN_EJECUTIVO, FormatoArchivo.MARKDOWN, new byte[0]));
    }

    @Test
    void noSePuedeCrearConContenidoNulo() {
        assertThrows(IllegalArgumentException.class, () -> new Resumen(
                UUID.randomUUID(), UUID.randomUUID(),
                PlantillaResumen.RESUMEN_EJECUTIVO, FormatoArchivo.MARKDOWN, null));
    }

    @Test
    void laGeneradaPorLaIaEsUnBorrador() {
        Resumen r = generado();

        assertEquals(OrigenResumen.IA, r.getOrigen());
        assertFalse(r.estaRevisado());
        assertNull(r.getRevisadoPor());
        assertNotNull(r.getGeneradoEn());
    }

    @Test
    void revisarCreaUnaVersionNuevaYConservaLaAnterior() {
        Resumen anterior = generado();
        UUID usuario = UUID.randomUUID();
        UUID nuevoId = UUID.randomUUID();

        Resumen revisado = Resumen.revisar(anterior, nuevoId, "# Acta corregida", usuario);

        assertEquals(nuevoId, revisado.getId());
        assertNotEquals(anterior.getId(), revisado.getId());
        assertEquals(anterior.getReunionId(), revisado.getReunionId());
        assertEquals(anterior.getPlantilla(), revisado.getPlantilla());
        assertEquals(anterior.getFormato(), revisado.getFormato());
        assertEquals("# Acta corregida", new String(revisado.getContenido(), StandardCharsets.UTF_8));
        assertEquals(OrigenResumen.REVISADO, revisado.getOrigen());
        assertTrue(revisado.estaRevisado());
        assertEquals(usuario, revisado.getRevisadoPor());
        assertEquals("resumen en markdown", new String(anterior.getContenido(), StandardCharsets.UTF_8));
        assertFalse(anterior.estaRevisado());
    }

    @Test
    void sinResumenPrevioNoHayNadaQueRevisar() {
        assertThrows(IllegalStateException.class,
                () -> Resumen.revisar(null, UUID.randomUUID(), "# Acta", UUID.randomUUID()));
    }

    @Test
    void laRevisionNoPuedeQuedarVacia() {
        assertThrows(IllegalArgumentException.class,
                () -> Resumen.revisar(generado(), UUID.randomUUID(), "  \n ", UUID.randomUUID()));
        assertThrows(IllegalArgumentException.class,
                () -> Resumen.revisar(generado(), UUID.randomUUID(), null, UUID.randomUUID()));
    }

    @Test
    void laRevisionTieneUnMaximoDeCaracteres() {
        String alLimite = "a".repeat(Resumen.MAXIMO_CARACTERES_REVISION);
        String demasiado = alLimite + "a";

        assertDoesNotThrow(() -> Resumen.revisar(generado(), UUID.randomUUID(), alLimite, UUID.randomUUID()));
        assertThrows(IllegalArgumentException.class,
                () -> Resumen.revisar(generado(), UUID.randomUUID(), demasiado, UUID.randomUUID()));
    }

    @Test
    void laRevisionNecesitaSaberQuienLaHace() {
        assertThrows(IllegalArgumentException.class,
                () -> Resumen.revisar(generado(), UUID.randomUUID(), "# Acta", null));
    }

    private static Resumen generado() {
        return new Resumen(UUID.randomUUID(), UUID.randomUUID(), PlantillaResumen.ACTA_FORMAL, FormatoArchivo.MARKDOWN,
                "resumen en markdown".getBytes(StandardCharsets.UTF_8));
    }
}
