package com.actasapp.backend.etiquetas.servicio;

import com.actasapp.backend.etiquetas.domain.Etiqueta;
import com.actasapp.backend.etiquetas.puertos.salida.EtiquetaRepositorioPuerto;
import org.junit.jupiter.api.Test;

import java.util.List;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

class GestorEtiquetasServiceTest {

    private final EtiquetaRepositorioPuerto repositorio = mock(EtiquetaRepositorioPuerto.class);
    private final GestorEtiquetasService servicio = new GestorEtiquetasService(repositorio);
    private final UUID usuarioId = UUID.randomUUID();

    @Test
    void creaLaEtiquetaDelUsuarioConElNombreLimpio() {
        when(repositorio.guardar(any())).thenAnswer(i -> i.getArgument(0));

        Etiqueta creada = servicio.crear(usuarioId, "  Junta ");

        assertEquals("Junta", creada.getNombre());
        assertEquals(usuarioId, creada.getUsuarioId());
    }

    @Test
    void unNombreRepetidoDelMismoUsuarioEsUnConflictoDeEstado() {
        when(repositorio.existeNombre(usuarioId, "Junta", null)).thenReturn(true);

        assertThrows(IllegalStateException.class, () -> servicio.crear(usuarioId, "Junta"));

        verify(repositorio, never()).guardar(any());
    }

    @Test
    void renombrarNoChocaConsigoMismaPeroSiConOtraEtiqueta() {
        Etiqueta existente = new Etiqueta(UUID.randomUUID(), usuarioId, "Junta");
        when(repositorio.buscarPorIdYUsuario(existente.getId(), usuarioId)).thenReturn(Optional.of(existente));
        when(repositorio.guardar(any())).thenAnswer(i -> i.getArgument(0));

        assertEquals("JUNTA", servicio.renombrar(usuarioId, existente.getId(), "JUNTA").getNombre());

        when(repositorio.existeNombre(usuarioId, "Asamblea", existente.getId())).thenReturn(true);
        assertThrows(IllegalStateException.class, () -> servicio.renombrar(usuarioId, existente.getId(), "Asamblea"));
    }

    @Test
    void noSePuedeRenombrarNiBorrarLaEtiquetaDeOtroUsuario() {
        UUID ajena = UUID.randomUUID();
        when(repositorio.buscarPorIdYUsuario(ajena, usuarioId)).thenReturn(Optional.empty());

        assertThrows(IllegalArgumentException.class, () -> servicio.renombrar(usuarioId, ajena, "X"));
        assertThrows(IllegalArgumentException.class, () -> servicio.eliminar(usuarioId, ajena));

        verify(repositorio, never()).eliminar(any());
    }

    @Test
    void eliminaLaEtiquetaPropia() {
        Etiqueta propia = new Etiqueta(UUID.randomUUID(), usuarioId, "Junta");
        when(repositorio.buscarPorIdYUsuario(propia.getId(), usuarioId)).thenReturn(Optional.of(propia));

        servicio.eliminar(usuarioId, propia.getId());

        verify(repositorio).eliminar(propia.getId());
    }

    @Test
    void asignarExigeQueTodasLasEtiquetasSeanDelUsuario() {
        UUID reunionId = UUID.randomUUID();
        Etiqueta propia = new Etiqueta(UUID.randomUUID(), usuarioId, "Junta");
        UUID ajena = UUID.randomUUID();
        when(repositorio.buscarPorIdYUsuario(propia.getId(), usuarioId)).thenReturn(Optional.of(propia));
        when(repositorio.buscarPorIdYUsuario(ajena, usuarioId)).thenReturn(Optional.empty());

        assertThrows(IllegalArgumentException.class,
                () -> servicio.asignar(usuarioId, reunionId, List.of(propia.getId(), ajena)));

        verify(repositorio, never()).reemplazarAsignacion(any(), any(), any());
    }

    @Test
    void asignarReemplazaLaAsignacionSinDuplicados() {
        UUID reunionId = UUID.randomUUID();
        Etiqueta propia = new Etiqueta(UUID.randomUUID(), usuarioId, "Junta");
        when(repositorio.buscarPorIdYUsuario(propia.getId(), usuarioId)).thenReturn(Optional.of(propia));

        servicio.asignar(usuarioId, reunionId, List.of(propia.getId(), propia.getId()));

        verify(repositorio).reemplazarAsignacion(eq(usuarioId), eq(reunionId), eq(Set.of(propia.getId())));
    }

    @Test
    void asignarListaVaciaQuitaTodasLasEtiquetas() {
        UUID reunionId = UUID.randomUUID();

        servicio.asignar(usuarioId, reunionId, List.of());

        verify(repositorio).reemplazarAsignacion(eq(usuarioId), eq(reunionId), eq(Set.of()));
    }
}
