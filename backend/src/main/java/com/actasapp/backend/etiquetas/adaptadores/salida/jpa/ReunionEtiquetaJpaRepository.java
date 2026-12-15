package com.actasapp.backend.etiquetas.adaptadores.salida.jpa;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;

import java.util.List;
import java.util.UUID;

public interface ReunionEtiquetaJpaRepository
        extends JpaRepository<ReunionEtiquetaJpaEntity, ReunionEtiquetaJpaEntity.Clave> {

    List<ReunionEtiquetaJpaEntity> findByUsuarioId(UUID usuarioId);

    /**
     * Borrado masivo inmediato, no el derivado: Hibernate ejecuta los INSERT antes
     * que los DELETE al hacer flush, y reinsertar un par que ya existía chocaría con
     * la clave primaria.
     */
    @Modifying(flushAutomatically = true, clearAutomatically = true)
    @Query("delete from ReunionEtiquetaJpaEntity r where r.reunionId = :reunionId")
    void borrarDeReunion(UUID reunionId);
}
