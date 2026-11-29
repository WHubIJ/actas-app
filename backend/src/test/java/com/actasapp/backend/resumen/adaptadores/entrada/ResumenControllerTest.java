package com.actasapp.backend.resumen.adaptadores.entrada;

import com.actasapp.backend.grabacion.domain.Reunion;
import com.actasapp.backend.resumen.domain.FormatoArchivo;
import com.actasapp.backend.resumen.domain.OrigenResumen;
import com.actasapp.backend.resumen.domain.PlantillaResumen;
import com.actasapp.backend.resumen.domain.Resumen;
import com.actasapp.backend.resumen.puertos.entrada.GenerarResumenUseCase;
import com.actasapp.backend.resumen.puertos.entrada.ObtenerResumenUseCase;
import com.actasapp.backend.resumen.puertos.entrada.RevisarResumenUseCase;
import com.actasapp.backend.shared.identidad.VerificarAccesoReunion;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.oauth2.jwt.Jwt;

import java.nio.charset.StandardCharsets;
import java.time.LocalDate;
import java.util.Optional;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

/** Controller plano con mocks (sin @SpringBootTest), mismo criterio que ArchivosControllerTest. */
class ResumenControllerTest {

    private final GenerarResumenUseCase generar = mock(GenerarResumenUseCase.class);
    private final ObtenerResumenUseCase obtener = mock(ObtenerResumenUseCase.class);
    private final RevisarResumenUseCase revisar = mock(RevisarResumenUseCase.class);
    private final VerificarAccesoReunion verificarAcceso = mock(VerificarAccesoReunion.class);
    private final ResumenController controller = new ResumenController(generar, obtener, revisar, verificarAcceso);

    private final UUID reunionId = UUID.randomUUID();
    private final UUID usuarioId = UUID.randomUUID();
    private final Jwt jwt = Jwt.withTokenValue("t").header("alg", "none").subject(usuarioId.toString()).build();

    ResumenControllerTest() {
        when(verificarAcceso.verificar(reunionId, usuarioId))
                .thenReturn(new Reunion(reunionId, UUID.randomUUID(), null, LocalDate.of(2026, 11, 29)));
    }

    @Test
    void actualDevuelveLaUltimaVersionConSuOrigen() {
        Resumen generado = resumen("# Acta");
        when(obtener.buscarActual(reunionId)).thenReturn(Optional.of(generado));

        ResponseEntity<ResumenController.ResumenResponse> respuesta = controller.actual(reunionId, jwt);

        assertEquals(HttpStatus.OK, respuesta.getStatusCode());
        assertEquals(generado.getId(), respuesta.getBody().resumenId());
        assertEquals("# Acta", respuesta.getBody().contenido());
        assertEquals(PlantillaResumen.ACTA_FORMAL, respuesta.getBody().plantilla());
        assertEquals(OrigenResumen.IA, respuesta.getBody().origen());
    }

    @Test
    void actualSinResumenDa204SinCuerpo() {
        when(obtener.buscarActual(reunionId)).thenReturn(Optional.empty());

        ResponseEntity<ResumenController.ResumenResponse> respuesta = controller.actual(reunionId, jwt);

        assertEquals(HttpStatus.NO_CONTENT, respuesta.getStatusCode());
        assertNull(respuesta.getBody());
    }

    @Test
    void revisarUsaElUsuarioDelJwt() {
        Resumen revisado = Resumen.revisar(resumen("# Acta"), UUID.randomUUID(), "# Acta corregida", usuarioId);
        when(revisar.revisar(reunionId, "# Acta corregida", usuarioId)).thenReturn(revisado);

        ResumenController.ResumenResponse respuesta =
                controller.revisar(reunionId, new ResumenController.RevisarResumenRequest("# Acta corregida"), jwt);

        assertEquals(OrigenResumen.REVISADO, respuesta.origen());
        assertEquals("# Acta corregida", respuesta.contenido());
    }

    @Test
    void reunionDeOtraOrganizacionNiSeLeeNiSeRevisa() {
        UUID ajena = UUID.randomUUID();
        when(verificarAcceso.verificar(ajena, usuarioId)).thenThrow(new IllegalArgumentException("Reunión no encontrada"));

        assertThrows(IllegalArgumentException.class, () -> controller.actual(ajena, jwt));
        assertThrows(IllegalArgumentException.class,
                () -> controller.revisar(ajena, new ResumenController.RevisarResumenRequest("# Acta"), jwt));
        verify(obtener, never()).buscarActual(any());
        verify(revisar, never()).revisar(any(), any(), any());
    }

    private Resumen resumen(String contenido) {
        return new Resumen(UUID.randomUUID(), reunionId, PlantillaResumen.ACTA_FORMAL, FormatoArchivo.MARKDOWN,
                contenido.getBytes(StandardCharsets.UTF_8));
    }
}
