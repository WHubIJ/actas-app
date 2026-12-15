package com.actasapp.backend.compartir.adaptadores.salida.jpa;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.UUID;

public interface EnlaceCompartidoJpaRepository extends JpaRepository<EnlaceCompartidoJpaEntity, UUID> {

    @Transactional
    @Modifying
    @Query("delete from EnlaceCompartidoJpaEntity e where e.expiraEn < :limite")
    int eliminarExpiradosAntesDe(@Param("limite") Instant limite);
}
