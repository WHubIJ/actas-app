package com.actasapp.backend.etiquetas.puertos.salida;

import com.actasapp.backend.etiquetas.domain.Etiqueta;

import java.util.Collection;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;

public interface EtiquetaRepositorioPuerto {

    Etiqueta guardar(Etiqueta etiqueta);

    /** Solo la devuelve si es del usuario: una etiqueta ajena es indistinguible de una inexistente. */
    Optional<Etiqueta> buscarPorIdYUsuario(UUID etiquetaId, UUID usuarioId);

    List<Etiqueta> listarPorUsuario(UUID usuarioId);

    /** @param excluirId etiqueta a ignorar (la que se está renombrando); puede ser null. */
    boolean existeNombre(UUID usuarioId, String nombre, UUID excluirId);

    void eliminar(UUID etiquetaId);

    void reemplazarAsignacion(UUID usuarioId, UUID reunionId, Collection<UUID> etiquetaIds);

    Map<UUID, List<UUID>> asignacionesPorUsuario(UUID usuarioId);
}
