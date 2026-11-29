package com.actasapp.backend.resumen.domain;

import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.UUID;

/**
 * Una versión del resumen de una reunión. Objeto de dominio puro, inmutable:
 * no hay mutators porque "se conservan todos los generados, no se
 * sobrescriben" (cada generación es una fila nueva, nunca un update). Revisar
 * tampoco modifica: crea una versión nueva con {@link #revisar} (ADR-010). La
 * versión persistida vive en adaptadores/salida/jpa/ResumenJpaEntity.
 */
public class Resumen {

    /** Tope de la revisión: un acta real cabe de sobra y evita guardar un texto desmesurado. */
    static final int MAXIMO_CARACTERES_REVISION = 100_000;

    private final UUID id;
    private final UUID reunionId;
    private final PlantillaResumen plantilla;
    private final FormatoArchivo formato;
    private final byte[] contenido;
    private final OrigenResumen origen;
    private final UUID revisadoPor;
    private final Instant generadoEn;

    /** Versión generada por la IA. */
    public Resumen(UUID id, UUID reunionId, PlantillaResumen plantilla, FormatoArchivo formato, byte[] contenido) {
        this(id, reunionId, plantilla, formato, contenido, OrigenResumen.IA, null, Instant.now());
    }

    private Resumen(UUID id, UUID reunionId, PlantillaResumen plantilla, FormatoArchivo formato, byte[] contenido,
                    OrigenResumen origen, UUID revisadoPor, Instant generadoEn) {
        if (contenido == null || contenido.length == 0) {
            throw new IllegalArgumentException("El contenido del resumen no puede estar vacío");
        }
        this.id = id;
        this.reunionId = reunionId;
        this.plantilla = plantilla;
        this.formato = formato;
        this.contenido = contenido;
        this.origen = origen;
        this.revisadoPor = revisadoPor;
        this.generadoEn = generadoEn;
    }

    /**
     * Versión revisada por una persona a partir de la última que existía.
     * Conserva reunión, plantilla y formato de {@code anterior}: revisar
     * corrige el texto, no cambia de qué reunión es ni cómo se generó.
     */
    public static Resumen revisar(Resumen anterior, UUID nuevoId, String contenido, UUID usuarioId) {
        if (anterior == null) {
            throw new IllegalStateException("No hay resumen que revisar: genera primero el resumen");
        }
        if (usuarioId == null) {
            throw new IllegalArgumentException("La revisión necesita saber quién la hace");
        }
        if (contenido == null || contenido.isBlank()) {
            throw new IllegalArgumentException("El acta revisada no puede quedar vacía");
        }
        if (contenido.length() > MAXIMO_CARACTERES_REVISION) {
            throw new IllegalArgumentException("El acta revisada supera el máximo de " + MAXIMO_CARACTERES_REVISION + " caracteres");
        }
        return new Resumen(nuevoId, anterior.reunionId, anterior.plantilla, anterior.formato,
                contenido.getBytes(StandardCharsets.UTF_8), OrigenResumen.REVISADO, usuarioId, Instant.now());
    }

    /** Desde la base de datos: lo guardado ya pasó las reglas al crearse. */
    public static Resumen reconstruir(UUID id, UUID reunionId, PlantillaResumen plantilla, FormatoArchivo formato,
                                      byte[] contenido, OrigenResumen origen, UUID revisadoPor, Instant generadoEn) {
        return new Resumen(id, reunionId, plantilla, formato, contenido, origen, revisadoPor, generadoEn);
    }

    public boolean estaRevisado() { return origen == OrigenResumen.REVISADO; }

    public UUID getId() { return id; }
    public UUID getReunionId() { return reunionId; }
    public PlantillaResumen getPlantilla() { return plantilla; }
    public FormatoArchivo getFormato() { return formato; }
    public byte[] getContenido() { return contenido; }
    public OrigenResumen getOrigen() { return origen; }
    /** Solo en las versiones revisadas; {@code null} en las de la IA. */
    public UUID getRevisadoPor() { return revisadoPor; }
    public Instant getGeneradoEn() { return generadoEn; }
}
