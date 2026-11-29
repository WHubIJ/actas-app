package com.actasapp.backend.resumen.domain;

/**
 * Quién escribió una versión del resumen (ADR-010). El estado del acta se
 * deriva de la última versión: `IA` es un borrador, `REVISADO` es un acta
 * que una persona ha dado por buena.
 */
public enum OrigenResumen {
    IA,
    REVISADO
}
