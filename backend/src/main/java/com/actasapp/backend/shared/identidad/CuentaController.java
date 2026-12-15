package com.actasapp.backend.shared.identidad;

import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.UUID;

/**
 * Adaptador de entrada: traduce el usuario autenticado (JWT de Supabase Auth,
 * ADR-005) a los datos de perfil que la pantalla de cuenta necesita. Sin caso
 * de uso/dominio de por medio: es una lectura, sin regla de negocio que proteger.
 */
@RestController
@RequestMapping("/api/cuenta")
public class CuentaController {

    private final PerfilJpaRepository perfilRepositorio;

    public CuentaController(PerfilJpaRepository perfilRepositorio) {
        this.perfilRepositorio = perfilRepositorio;
    }

    public record CuentaResponse(String nombre, String email) {}

    @GetMapping
    public CuentaResponse miCuenta(@AuthenticationPrincipal Jwt jwt) {
        UUID usuarioId = UUID.fromString(jwt.getSubject());
        String email = jwt.getClaimAsString("email");
        String nombre = perfilRepositorio.findById(usuarioId).map(PerfilJpaEntity::getNombre).orElse(null);

        return new CuentaResponse(nombre, email);
    }
}
