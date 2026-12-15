package com.actasapp.backend.etiquetas.adaptadores.salida.jpa;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

/** Interfaz técnica de Spring Data. No confundir con el puerto EtiquetaRepositorioPuerto. */
public interface EtiquetaJpaRepository extends JpaRepository<EtiquetaJpaEntity, UUID> {

    Optional<EtiquetaJpaEntity> findByIdAndUsuarioId(UUID id, UUID usuarioId);

    List<EtiquetaJpaEntity> findByUsuarioIdOrderByNombreAsc(UUID usuarioId);
}
