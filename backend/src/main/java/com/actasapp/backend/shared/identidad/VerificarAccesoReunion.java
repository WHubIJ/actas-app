package com.actasapp.backend.shared.identidad;

import com.actasapp.backend.grabacion.domain.Reunion;
import com.actasapp.backend.grabacion.puertos.entrada.ConsultarReunionesUseCase;
import org.springframework.stereotype.Component;

import java.util.UUID;

/**
 * Comprueba que una reunión sea del usuario autenticado (ADR-011),
 * antes de dejar leer o generar cualquier contenido derivado de ella (resumen,
 * transcripción, archivo descargable). Sin esto, cualquier cuenta autenticada
 * podía pedir el contenido de una reunión de otro usuario solo con su UUID
 * (IDOR) — lo que `listar()` en `GrabacionController` ya evitaba al filtrar por
 * usuario, pero ningún otro endpoint que recibe `reunionId` directo hacía.
 *
 * Vive en shared/, no en `grabacion`: lo necesitan `resumen`, `transcripcion` y
 * `shared/archivos`, que no pueden depender de `grabacion` salvo a través de su
 * puerto de entrada ({@code ConsultarReunionesUseCase}) — generalización de la
 * misma excepción ya documentada para `shared/archivos` -> `resumen`: `shared/`
 * puede depender del puerto de entrada de un módulo de épica cuando necesita
 * orquestar algo transversal, nunca al revés ni a través de sus adaptadores
 * internos (ver `backend/CLAUDE.md`).
 */
@Component
public class VerificarAccesoReunion {

    private final ConsultarReunionesUseCase consultarReuniones;

    public VerificarAccesoReunion(ConsultarReunionesUseCase consultarReuniones) {
        this.consultarReuniones = consultarReuniones;
    }

    /**
     * @return la reunión, solo si es del usuario autenticado.
     * Lanza el mismo {@code IllegalArgumentException} de "no encontrada" (en vez de
     * un código de "no autorizado") a propósito: así quien no es dueño de la reunión
     * no puede distinguir si no existe o si existe pero no es suya.
     */
    public Reunion verificar(UUID reunionId, UUID usuarioId) {
        Reunion reunion = consultarReuniones.buscarPorId(reunionId);
        if (!reunion.getUsuarioId().equals(usuarioId)) {
            throw new IllegalArgumentException("Reunión no encontrada: " + reunionId);
        }
        return reunion;
    }
}
