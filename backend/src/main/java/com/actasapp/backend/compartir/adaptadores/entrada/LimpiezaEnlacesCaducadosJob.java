package com.actasapp.backend.compartir.adaptadores.entrada;

import com.actasapp.backend.compartir.puertos.entrada.LimpiarEnlacesCaducadosUseCase;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

/**
 * Dispara la limpieza periódica. El retardo inicial corto es a propósito: en el
 * plan gratuito de Render el servicio se duerme y se reinicia a menudo, así que
 * un cron a hora fija podría no coincidir nunca con el servicio despierto.
 */
@Component
public class LimpiezaEnlacesCaducadosJob {

    private static final Logger log = LoggerFactory.getLogger(LimpiezaEnlacesCaducadosJob.class);

    private final LimpiarEnlacesCaducadosUseCase limpieza;

    public LimpiezaEnlacesCaducadosJob(LimpiarEnlacesCaducadosUseCase limpieza) {
        this.limpieza = limpieza;
    }

    @Scheduled(initialDelayString = "PT1M", fixedDelayString = "PT1H")
    public void limpiar() {
        try {
            int borrados = limpieza.limpiarCaducados();
            if (borrados > 0) {
                log.info("Enlaces compartidos caducados borrados: {}", borrados);
            }
        } catch (RuntimeException e) {
            // Un fallo puntual de BD no debe tumbar el planificador: se reintenta en la hora siguiente.
            log.warn("No se pudieron borrar los enlaces caducados", e);
        }
    }
}
