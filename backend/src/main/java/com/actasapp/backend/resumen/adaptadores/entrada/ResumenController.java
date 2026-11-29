package com.actasapp.backend.resumen.adaptadores.entrada;

import com.actasapp.backend.grabacion.domain.Reunion;
import com.actasapp.backend.resumen.domain.DatosReunion;
import com.actasapp.backend.resumen.domain.FormatoArchivo;
import com.actasapp.backend.resumen.domain.PlantillaResumen;
import com.actasapp.backend.resumen.domain.Resumen;
import com.actasapp.backend.resumen.domain.OrigenResumen;
import com.actasapp.backend.resumen.puertos.entrada.GenerarResumenUseCase;
import com.actasapp.backend.resumen.puertos.entrada.ObtenerResumenUseCase;
import com.actasapp.backend.resumen.puertos.entrada.RevisarResumenUseCase;
import com.actasapp.backend.shared.identidad.VerificarAccesoReunion;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.UUID;

/**
 * Adaptador de entrada: traduce peticiones HTTP a llamadas al caso de uso.
 * No contiene lógica de negocio.
 *
 * `transcripcion` viaja en el body porque `resumen` no puede depender de
 * `transcripcion` (los módulos no se llaman entre sí) — el frontend ya la
 * tiene (GET /api/transcripcion/{reunionId}) y la pasa aquí directamente.
 */
@RestController
@RequestMapping("/api/resumen")
public class ResumenController {

    private final GenerarResumenUseCase generarResumen;
    private final ObtenerResumenUseCase obtenerResumen;
    private final RevisarResumenUseCase revisarResumen;
    private final VerificarAccesoReunion verificarAcceso;

    public ResumenController(GenerarResumenUseCase generarResumen, ObtenerResumenUseCase obtenerResumen,
                             RevisarResumenUseCase revisarResumen, VerificarAccesoReunion verificarAcceso) {
        this.generarResumen = generarResumen;
        this.obtenerResumen = obtenerResumen;
        this.revisarResumen = revisarResumen;
        this.verificarAcceso = verificarAcceso;
    }

    public record GenerarResumenRequest(UUID reunionId, String transcripcion, PlantillaResumen plantilla, FormatoArchivo formato) {}

    public record RevisarResumenRequest(String contenido) {}

    /**
     * Una versión del resumen. `contenido` como texto: se persiste siempre en
     * MARKDOWN (UTF-8). `origen` dice si es el borrador de la IA o el acta ya
     * revisada (ADR-010); no se expone quién la revisó hasta que la UI lo use.
     */
    public record ResumenResponse(UUID resumenId, String contenido, PlantillaResumen plantilla,
                                  OrigenResumen origen, Instant generadoEn) {
        static ResumenResponse de(Resumen resumen) {
            return new ResumenResponse(resumen.getId(), new String(resumen.getContenido(), StandardCharsets.UTF_8),
                    resumen.getPlantilla(), resumen.getOrigen(), resumen.getGeneradoEn());
        }
    }

    @PostMapping
    public ResumenResponse generar(@RequestBody GenerarResumenRequest req, @AuthenticationPrincipal Jwt jwt) {
        Reunion reunion = verificarAcceso.verificar(req.reunionId(), UUID.fromString(jwt.getSubject()));
        // GeneradorDocumentoAdapter solo genera bytes reales para MARKDOWN; sin esta
        // comprobación, PDF/WORD llegaban hasta su UnsupportedOperationException y
        // caían en el catch-all de RuntimeException como 500, no como un 400 claro
        // (mismo criterio ya usado en ArchivosController para esta misma limitación).
        if (req.formato() != FormatoArchivo.MARKDOWN) {
            throw new IllegalArgumentException(
                    "Todavía solo se puede generar el resumen en Markdown; PDF y Word están pendientes de implementar");
        }
        Resumen resumen = generarResumen.generarResumen(
                req.reunionId(), req.transcripcion(), aDatosReunion(reunion), req.plantilla(), req.formato());
        return ResumenResponse.de(resumen);
    }

    /** Versión actual del resumen; `204` si aún no se ha generado ninguno, que es un estado normal y no un error. */
    @GetMapping("/{reunionId}")
    public ResponseEntity<ResumenResponse> actual(@PathVariable UUID reunionId, @AuthenticationPrincipal Jwt jwt) {
        verificarAcceso.verificar(reunionId, UUID.fromString(jwt.getSubject()));
        return obtenerResumen.buscarActual(reunionId)
                .map(resumen -> ResponseEntity.ok(ResumenResponse.de(resumen)))
                .orElseGet(() -> ResponseEntity.noContent().build());
    }

    /** Guarda el acta revisada como versión nueva. El autor sale del JWT, nunca del body. */
    @PostMapping("/{reunionId}/revision")
    public ResumenResponse revisar(@PathVariable UUID reunionId, @RequestBody RevisarResumenRequest req,
                                   @AuthenticationPrincipal Jwt jwt) {
        UUID usuarioId = UUID.fromString(jwt.getSubject());
        verificarAcceso.verificar(reunionId, usuarioId);
        return ResumenResponse.de(revisarResumen.revisar(reunionId, req.contenido(), usuarioId));
    }

    /**
     * La cabecera sale de la reunión guardada, no del body: es la misma que ya
     * devolvió {@code verificar} (sin consulta extra) y el cliente no puede
     * colar una fecha o unos asistentes distintos de los registrados. Misma
     * vía que usa {@code ArchivosController} para la fecha del PDF.
     */
    static DatosReunion aDatosReunion(Reunion reunion) {
        return new DatosReunion(reunion.getTitulo(), reunion.getFecha(), reunion.getHora(),
                reunion.getLugar(), reunion.getParticipantes());
    }
}
