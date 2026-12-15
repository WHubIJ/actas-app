package com.actasapp.backend.grabacion.puertos.entrada;

import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

public interface IniciarReunionUseCase {

    /**
     * @param titulo opcional, capturado manualmente por el usuario antes de grabar.
     * @param participantes opcional, mismo origen que titulo.
     */
    UUID iniciarReunion(UUID usuarioId, LocalDate fecha, String titulo, List<String> participantes);
}
