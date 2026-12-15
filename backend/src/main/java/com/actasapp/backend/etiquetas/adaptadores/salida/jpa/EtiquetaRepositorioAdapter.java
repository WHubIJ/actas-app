package com.actasapp.backend.etiquetas.adaptadores.salida.jpa;

import com.actasapp.backend.etiquetas.domain.Etiqueta;
import com.actasapp.backend.etiquetas.puertos.salida.EtiquetaRepositorioPuerto;
import org.springframework.stereotype.Component;

import java.util.Collection;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;

/** Único lugar que traduce entre {@link Etiqueta} y sus entidades JPA. */
@Component
public class EtiquetaRepositorioAdapter implements EtiquetaRepositorioPuerto {

    private final EtiquetaJpaRepository etiquetas;
    private final ReunionEtiquetaJpaRepository asignaciones;

    public EtiquetaRepositorioAdapter(EtiquetaJpaRepository etiquetas, ReunionEtiquetaJpaRepository asignaciones) {
        this.etiquetas = etiquetas;
        this.asignaciones = asignaciones;
    }

    @Override
    public Etiqueta guardar(Etiqueta etiqueta) {
        etiquetas.save(new EtiquetaJpaEntity(etiqueta.getId(), etiqueta.getUsuarioId(), etiqueta.getNombre()));
        return etiqueta;
    }

    @Override
    public Optional<Etiqueta> buscarPorIdYUsuario(UUID etiquetaId, UUID usuarioId) {
        return etiquetas.findByIdAndUsuarioId(etiquetaId, usuarioId).map(this::aDominio);
    }

    @Override
    public List<Etiqueta> listarPorUsuario(UUID usuarioId) {
        return etiquetas.findByUsuarioIdOrderByNombreAsc(usuarioId).stream().map(this::aDominio).toList();
    }

    @Override
    public boolean existeNombre(UUID usuarioId, String nombre, UUID excluirId) {
        String clave = Etiqueta.claveDeComparacion(nombre);
        return etiquetas.findByUsuarioIdOrderByNombreAsc(usuarioId).stream()
                .filter(e -> !e.getId().equals(excluirId))
                .anyMatch(e -> Etiqueta.claveDeComparacion(e.getNombre()).equals(clave));
    }

    @Override
    public void eliminar(UUID etiquetaId) {
        etiquetas.deleteById(etiquetaId);
    }

    @Override
    public void reemplazarAsignacion(UUID usuarioId, UUID reunionId, Collection<UUID> etiquetaIds) {
        asignaciones.borrarDeReunion(reunionId);
        asignaciones.saveAll(etiquetaIds.stream()
                .map(etiquetaId -> new ReunionEtiquetaJpaEntity(reunionId, etiquetaId, usuarioId))
                .toList());
    }

    @Override
    public Map<UUID, List<UUID>> asignacionesPorUsuario(UUID usuarioId) {
        Map<UUID, List<UUID>> porReunion = new LinkedHashMap<>();
        for (ReunionEtiquetaJpaEntity fila : asignaciones.findByUsuarioId(usuarioId)) {
            porReunion.computeIfAbsent(fila.getReunionId(), k -> new java.util.ArrayList<>()).add(fila.getEtiquetaId());
        }
        return porReunion;
    }

    private Etiqueta aDominio(EtiquetaJpaEntity e) {
        return new Etiqueta(e.getId(), e.getUsuarioId(), e.getNombre());
    }
}
