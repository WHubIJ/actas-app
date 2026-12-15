package com.actasapp.backend.etiquetas.adaptadores.entrada;

import com.actasapp.backend.etiquetas.domain.Etiqueta;
import com.actasapp.backend.etiquetas.puertos.entrada.GestionarEtiquetasUseCase;
import com.actasapp.backend.shared.identidad.VerificarAccesoReunion;
import org.junit.jupiter.api.Test;
import org.springframework.security.oauth2.jwt.Jwt;

import java.util.List;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

/** Mismo criterio que GrabacionControllerTest: todo endpoint con `reunionId` pasa por VerificarAccesoReunion. */
class EtiquetasControllerTest {

    private final GestionarEtiquetasUseCase etiquetas = mock(GestionarEtiquetasUseCase.class);
    private final VerificarAccesoReunion verificarAcceso = mock(VerificarAccesoReunion.class);
    private final EtiquetasController controller = new EtiquetasController(etiquetas, verificarAcceso);

    private Jwt jwtDe(UUID usuarioId) {
        return Jwt.withTokenValue("token").header("alg", "none").claim("sub", usuarioId.toString()).build();
    }

    @Test
    void asignarRechazaUnaReunionDeOtroUsuarioSinTocarLasEtiquetas() {
        UUID usuarioId = UUID.randomUUID();
        UUID reunionAjena = UUID.randomUUID();
        when(verificarAcceso.verificar(eq(reunionAjena), eq(usuarioId)))
                .thenThrow(new IllegalArgumentException("Reunión no encontrada: " + reunionAjena));

        assertThrows(IllegalArgumentException.class,
                () -> controller.asignar(reunionAjena, new EtiquetasController.AsignarEtiquetasRequest(List.of()), jwtDe(usuarioId)));

        verify(etiquetas, never()).asignar(any(), any(), any());
    }

    @Test
    void asignarUsaElUsuarioDelTokenYTratarLaListaNulaComoVacia() {
        UUID usuarioId = UUID.randomUUID();
        UUID reunionId = UUID.randomUUID();

        controller.asignar(reunionId, new EtiquetasController.AsignarEtiquetasRequest(null), jwtDe(usuarioId));

        verify(etiquetas).asignar(usuarioId, reunionId, List.of());
    }

    @Test
    void crearUsaElUsuarioDelToken() {
        UUID usuarioId = UUID.randomUUID();
        when(etiquetas.crear(usuarioId, "Junta")).thenReturn(new Etiqueta(UUID.randomUUID(), usuarioId, "Junta"));

        controller.crear(new EtiquetasController.EtiquetaRequest("Junta"), jwtDe(usuarioId));

        verify(etiquetas).crear(usuarioId, "Junta");
    }
}
