package com.actasapp.backend.etiquetas.servicio;

import com.actasapp.backend.etiquetas.domain.Etiqueta;
import com.actasapp.backend.etiquetas.puertos.entrada.GestionarEtiquetasUseCase;
import com.actasapp.backend.etiquetas.puertos.salida.EtiquetaRepositorioPuerto;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.Collection;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

@Service
public class GestorEtiquetasService implements GestionarEtiquetasUseCase {

    private final EtiquetaRepositorioPuerto repositorio;

    public GestorEtiquetasService(EtiquetaRepositorioPuerto repositorio) {
        this.repositorio = repositorio;
    }

    @Override
    public List<Etiqueta> listar(UUID usuarioId) {
        return repositorio.listarPorUsuario(usuarioId);
    }

    @Override
    public Etiqueta crear(UUID usuarioId, String nombre) {
        Etiqueta etiqueta = new Etiqueta(UUID.randomUUID(), usuarioId, nombre);
        exigirNombreLibre(usuarioId, etiqueta.getNombre(), null);
        return repositorio.guardar(etiqueta);
    }

    @Override
    public Etiqueta renombrar(UUID usuarioId, UUID etiquetaId, String nombre) {
        Etiqueta etiqueta = buscar(usuarioId, etiquetaId);
        etiqueta.renombrar(nombre);
        exigirNombreLibre(usuarioId, etiqueta.getNombre(), etiquetaId);
        return repositorio.guardar(etiqueta);
    }

    @Override
    public void eliminar(UUID usuarioId, UUID etiquetaId) {
        buscar(usuarioId, etiquetaId);
        repositorio.eliminar(etiquetaId);
    }

    @Override
    @Transactional
    public void asignar(UUID usuarioId, UUID reunionId, Collection<UUID> etiquetaIds) {
        Set<UUID> ids = Set.copyOf(etiquetaIds);
        ids.forEach(id -> buscar(usuarioId, id));
        repositorio.reemplazarAsignacion(usuarioId, reunionId, ids);
    }

    @Override
    public Map<UUID, List<UUID>> asignacionesDe(UUID usuarioId) {
        return repositorio.asignacionesPorUsuario(usuarioId);
    }

    private Etiqueta buscar(UUID usuarioId, UUID etiquetaId) {
        return repositorio.buscarPorIdYUsuario(etiquetaId, usuarioId)
                .orElseThrow(() -> new IllegalArgumentException("Etiqueta no encontrada: " + etiquetaId));
    }

    private void exigirNombreLibre(UUID usuarioId, String nombre, UUID excluirId) {
        if (repositorio.existeNombre(usuarioId, nombre, excluirId)) {
            throw new IllegalStateException("Ya tienes una etiqueta llamada \"" + nombre + "\"");
        }
    }
}
