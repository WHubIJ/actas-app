package com.actasapp.backend.etiquetas.puertos.entrada;

import com.actasapp.backend.etiquetas.domain.Etiqueta;

import java.util.Collection;
import java.util.List;
import java.util.Map;
import java.util.UUID;

public interface GestionarEtiquetasUseCase {

    List<Etiqueta> listar(UUID usuarioId);

    /** Nombre repetido (sin distinguir mayúsculas) entre las etiquetas del usuario: 409. */
    Etiqueta crear(UUID usuarioId, String nombre);

    Etiqueta renombrar(UUID usuarioId, UUID etiquetaId, String nombre);

    /** Quita la etiqueta de todas las reuniones; las reuniones no se tocan. */
    void eliminar(UUID usuarioId, UUID etiquetaId);

    /**
     * Sustituye las etiquetas de una reunión por exactamente estas. Quien llama ya
     * comprobó que la reunión es del usuario ({@code VerificarAccesoReunion}); aquí
     * se comprueba que cada etiqueta también lo es.
     */
    void asignar(UUID usuarioId, UUID reunionId, Collection<UUID> etiquetaIds);

    /** Para filtrar y pintar etiquetas en las listas sin una petición por reunión: reunionId a ids de etiqueta. */
    Map<UUID, List<UUID>> asignacionesDe(UUID usuarioId);
}
