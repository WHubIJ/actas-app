package com.actasapp.backend.etiquetas.domain;

import java.util.Locale;
import java.util.UUID;

/**
 * Etiqueta propia de un usuario para agrupar sus reuniones (ADR-012). Objeto de
 * dominio puro: la unicidad del nombre entre las etiquetas del usuario la
 * comprueba el servicio con el repositorio, porque necesita conocer las demás.
 */
public class Etiqueta {

    public static final int NOMBRE_MAXIMO = 40;

    private final UUID id;
    private final UUID usuarioId;
    private String nombre;

    public Etiqueta(UUID id, UUID usuarioId, String nombre) {
        if (usuarioId == null) {
            throw new IllegalArgumentException("La etiqueta debe tener un usuario dueño");
        }
        this.id = id;
        this.usuarioId = usuarioId;
        this.nombre = validarNombre(nombre);
    }

    public void renombrar(String nombre) {
        this.nombre = validarNombre(nombre);
    }

    /** Las etiquetas "Junta" y " junta " son la misma para su dueño (igual que el índice único de V16). */
    public static String claveDeComparacion(String nombre) {
        return nombre.trim().toLowerCase(Locale.ROOT);
    }

    private static String validarNombre(String nombre) {
        String limpio = nombre == null ? "" : nombre.trim();
        if (limpio.isEmpty()) {
            throw new IllegalArgumentException("La etiqueta necesita un nombre");
        }
        if (limpio.length() > NOMBRE_MAXIMO) {
            throw new IllegalArgumentException("El nombre de la etiqueta no puede pasar de " + NOMBRE_MAXIMO + " caracteres");
        }
        return limpio;
    }

    public UUID getId() { return id; }
    public UUID getUsuarioId() { return usuarioId; }
    public String getNombre() { return nombre; }
}
