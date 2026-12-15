package com.actasapp.backend.etiquetas.adaptadores.salida.jpa;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.IdClass;
import jakarta.persistence.Table;

import java.io.Serializable;
import java.util.UUID;

/**
 * Fila de la tabla puente. `usuario_id` repite al dueño porque V16 lo usa en dos
 * claves foráneas compuestas que impiden etiquetar con la etiqueta de otra persona.
 */
@Entity
@Table(name = "reunion_etiqueta")
@IdClass(ReunionEtiquetaJpaEntity.Clave.class)
public class ReunionEtiquetaJpaEntity {

    public record Clave(UUID reunionId, UUID etiquetaId) implements Serializable {}

    @Id
    @Column(name = "reunion_id")
    private UUID reunionId;

    @Id
    @Column(name = "etiqueta_id")
    private UUID etiquetaId;

    @Column(name = "usuario_id", nullable = false)
    private UUID usuarioId;

    protected ReunionEtiquetaJpaEntity() {} // requerido por JPA

    public ReunionEtiquetaJpaEntity(UUID reunionId, UUID etiquetaId, UUID usuarioId) {
        this.reunionId = reunionId;
        this.etiquetaId = etiquetaId;
        this.usuarioId = usuarioId;
    }

    public UUID getReunionId() { return reunionId; }
    public UUID getEtiquetaId() { return etiquetaId; }
    public UUID getUsuarioId() { return usuarioId; }
}
