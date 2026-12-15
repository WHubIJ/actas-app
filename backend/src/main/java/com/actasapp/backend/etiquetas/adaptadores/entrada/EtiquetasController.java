package com.actasapp.backend.etiquetas.adaptadores.entrada;

import com.actasapp.backend.etiquetas.domain.Etiqueta;
import com.actasapp.backend.etiquetas.puertos.entrada.GestionarEtiquetasUseCase;
import com.actasapp.backend.shared.identidad.VerificarAccesoReunion;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.Map;
import java.util.UUID;

/** Adaptador de entrada: solo traduce HTTP a {@link GestionarEtiquetasUseCase} (ADR-012). */
@RestController
@RequestMapping("/api")
public class EtiquetasController {

    private final GestionarEtiquetasUseCase etiquetas;
    private final VerificarAccesoReunion verificarAcceso;

    public EtiquetasController(GestionarEtiquetasUseCase etiquetas, VerificarAccesoReunion verificarAcceso) {
        this.etiquetas = etiquetas;
        this.verificarAcceso = verificarAcceso;
    }

    public record EtiquetaRequest(String nombre) {}
    public record EtiquetaResponse(UUID id, String nombre) {}
    public record AsignarEtiquetasRequest(List<UUID> etiquetaIds) {}

    @GetMapping("/etiquetas")
    public List<EtiquetaResponse> listar(@AuthenticationPrincipal Jwt jwt) {
        return etiquetas.listar(usuarioDe(jwt)).stream().map(EtiquetasController::aRespuesta).toList();
    }

    @PostMapping("/etiquetas")
    @ResponseStatus(HttpStatus.CREATED)
    public EtiquetaResponse crear(@RequestBody EtiquetaRequest req, @AuthenticationPrincipal Jwt jwt) {
        return aRespuesta(etiquetas.crear(usuarioDe(jwt), req.nombre()));
    }

    @PutMapping("/etiquetas/{etiquetaId}")
    public EtiquetaResponse renombrar(@PathVariable UUID etiquetaId, @RequestBody EtiquetaRequest req,
                                      @AuthenticationPrincipal Jwt jwt) {
        return aRespuesta(etiquetas.renombrar(usuarioDe(jwt), etiquetaId, req.nombre()));
    }

    @DeleteMapping("/etiquetas/{etiquetaId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void eliminar(@PathVariable UUID etiquetaId, @AuthenticationPrincipal Jwt jwt) {
        etiquetas.eliminar(usuarioDe(jwt), etiquetaId);
    }

    /**
     * Todas las asignaciones del usuario en una sola respuesta (reunionId a ids de
     * etiqueta), como `GET /api/transcripcion/estados`: evita una petición por
     * tarjeta y deja filtrar por etiqueta en el cliente.
     */
    @GetMapping("/etiquetas/por-reunion")
    public Map<UUID, List<UUID>> porReunion(@AuthenticationPrincipal Jwt jwt) {
        return etiquetas.asignacionesDe(usuarioDe(jwt));
    }

    /** Sustituye las etiquetas de la reunión por exactamente las indicadas; lista vacía las quita todas. */
    @PutMapping("/reuniones/{reunionId}/etiquetas")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void asignar(@PathVariable UUID reunionId, @RequestBody AsignarEtiquetasRequest req,
                        @AuthenticationPrincipal Jwt jwt) {
        UUID usuarioId = usuarioDe(jwt);
        verificarAcceso.verificar(reunionId, usuarioId);
        etiquetas.asignar(usuarioId, reunionId, req.etiquetaIds() != null ? req.etiquetaIds() : List.of());
    }

    private static UUID usuarioDe(Jwt jwt) {
        return UUID.fromString(jwt.getSubject());
    }

    private static EtiquetaResponse aRespuesta(Etiqueta etiqueta) {
        return new EtiquetaResponse(etiqueta.getId(), etiqueta.getNombre());
    }
}
