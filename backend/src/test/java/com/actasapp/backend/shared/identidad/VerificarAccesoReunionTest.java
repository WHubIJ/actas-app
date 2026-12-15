package com.actasapp.backend.shared.identidad;

import com.actasapp.backend.grabacion.domain.Reunion;
import com.actasapp.backend.grabacion.puertos.entrada.ConsultarReunionesUseCase;
import org.junit.jupiter.api.Test;

import java.time.LocalDate;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.assertSame;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

/** El aislamiento por usuario (ADR-012) es el único control de acceso del sistema: se prueba solo. */
class VerificarAccesoReunionTest {

    private final ConsultarReunionesUseCase consultarReuniones = mock(ConsultarReunionesUseCase.class);
    private final VerificarAccesoReunion verificarAcceso = new VerificarAccesoReunion(consultarReuniones);

    @Test
    void dejaPasarAlDuenoDeLaReunion() {
        UUID duenoId = UUID.randomUUID();
        Reunion reunion = new Reunion(UUID.randomUUID(), duenoId, LocalDate.now());
        when(consultarReuniones.buscarPorId(reunion.getId())).thenReturn(reunion);

        assertSame(reunion, verificarAcceso.verificar(reunion.getId(), duenoId));
    }

    @Test
    void rechazaAOtroUsuarioConElMismoErrorQueUnaReunionInexistente() {
        Reunion reunion = new Reunion(UUID.randomUUID(), UUID.randomUUID(), LocalDate.now());
        when(consultarReuniones.buscarPorId(reunion.getId())).thenReturn(reunion);

        IllegalArgumentException ajena = assertThrows(IllegalArgumentException.class,
                () -> verificarAcceso.verificar(reunion.getId(), UUID.randomUUID()));

        // Si el mensaje delatara "existe pero no es tuya", se podrían sondear UUIDs ajenos.
        assertSame(true, ajena.getMessage().startsWith("Reunión no encontrada"));
    }
}
