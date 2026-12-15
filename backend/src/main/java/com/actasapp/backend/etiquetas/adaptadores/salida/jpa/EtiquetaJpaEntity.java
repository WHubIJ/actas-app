package com.actasapp.backend.etiquetas.adaptadores.salida.jpa;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

import java.util.UUID;

@Entity
@Table(name = "etiqueta")
public class EtiquetaJpaEntity {

    @Id
    private UUID id;

    @Column(name = "usuario_id", nullable = false)
    private UUID usuarioId;

    @Column(nullable = false)
    private String nombre;

    protected EtiquetaJpaEntity() {} // requerido por JPA

    public EtiquetaJpaEntity(UUID id, UUID usuarioId, String nombre) {
        this.id = id;
        this.usuarioId = usuarioId;
        this.nombre = nombre;
    }

    public UUID getId() { return id; }
    public UUID getUsuarioId() { return usuarioId; }
    public String getNombre() { return nombre; }
}
