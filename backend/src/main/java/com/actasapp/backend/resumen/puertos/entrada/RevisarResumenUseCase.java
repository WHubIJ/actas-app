package com.actasapp.backend.resumen.puertos.entrada;

import com.actasapp.backend.resumen.domain.Resumen;

import java.util.UUID;

/**
 * Guarda el acta revisada por una persona como versión nueva del último
 * resumen de la reunión (ADR-010). No sobrescribe nada: la versión de la IA
 * se conserva. Sin resumen previo no hay nada que revisar.
 */
public interface RevisarResumenUseCase {
    Resumen revisar(UUID reunionId, String contenido, UUID usuarioId);
}
