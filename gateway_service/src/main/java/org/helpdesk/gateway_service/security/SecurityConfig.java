package org.helpdesk.gateway_service.security;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.core.convert.converter.Converter;
import org.springframework.http.HttpMethod;
import org.springframework.security.authentication.AbstractAuthenticationToken;
import org.springframework.security.config.annotation.web.reactive.EnableWebFluxSecurity;
import org.springframework.security.config.web.server.ServerHttpSecurity;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.oauth2.core.DelegatingOAuth2TokenValidator;
import org.springframework.security.oauth2.core.OAuth2Error;
import org.springframework.security.oauth2.core.OAuth2TokenValidator;
import org.springframework.security.oauth2.core.OAuth2TokenValidatorResult;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.security.oauth2.jwt.JwtValidators;
import org.springframework.security.oauth2.jwt.NimbusReactiveJwtDecoder;
import org.springframework.security.oauth2.jwt.ReactiveJwtDecoder;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationConverter;
import org.springframework.security.oauth2.server.resource.authentication.ReactiveJwtAuthenticationConverterAdapter;
import org.springframework.security.web.server.SecurityWebFilterChain;
import reactor.core.publisher.Mono;

import java.util.Collection;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;

@Configuration
@EnableWebFluxSecurity
public class SecurityConfig {

    @Bean
    public ReactiveJwtDecoder jwtDecoder(
            @Value("${spring.security.oauth2.resourceserver.jwt.issuer-uri}") String issuerUri,
            @Value("${spring.security.oauth2.resourceserver.jwt.jwk-set-uri}") String jwkSetUri,
            @Value("${keycloak.resource-client-id:helpdesk-gateway}") String resourceClientId) {
        NimbusReactiveJwtDecoder decoder = NimbusReactiveJwtDecoder.withJwkSetUri(jwkSetUri).build();
        OAuth2TokenValidator<Jwt> audienceValidator = jwt -> {
            List<String> audience = jwt.getAudience();
            if (audience != null && audience.contains(resourceClientId)) {
                return OAuth2TokenValidatorResult.success();
            }
            return OAuth2TokenValidatorResult.failure(
                    new OAuth2Error("invalid_token", "Required audience is missing", null));
        };
        decoder.setJwtValidator(new DelegatingOAuth2TokenValidator<>(
                JwtValidators.createDefaultWithIssuer(issuerUri),
                audienceValidator));
        return decoder;
    }

    @Bean
    public Converter<Jwt, Mono<AbstractAuthenticationToken>> keycloakJwtAuthenticationConverter(
            @Value("${keycloak.resource-client-id:helpdesk-gateway}") String resourceClientId) {
        JwtAuthenticationConverter delegate = new JwtAuthenticationConverter();
        delegate.setJwtGrantedAuthoritiesConverter(jwt -> {
            Set<GrantedAuthority> authorities = new HashSet<>();

            // 1. Realm roles: realm_access.roles
            Map<String, Object> realmAccess = jwt.getClaim("realm_access");
            if (realmAccess != null && realmAccess.get("roles") instanceof Collection<?> roles) {
                for (Object role : roles) {
                    if (role != null) {
                        authorities.add(new SimpleGrantedAuthority("ROLE_" + role.toString().toUpperCase()));
                    }
                }
            }

            // 2. Client roles: resource_access.<clientId>.roles
            Map<String, Object> resourceAccess = jwt.getClaim("resource_access");
            if (resourceAccess != null && resourceAccess.get(resourceClientId) instanceof Map<?, ?> clientAccess) {
                if (clientAccess.get("roles") instanceof Collection<?> clientRoles) {
                    for (Object role : clientRoles) {
                        if (role != null) {
                            authorities.add(new SimpleGrantedAuthority("ROLE_" + role.toString().toUpperCase()));
                        }
                    }
                }
            }

            return authorities;
        });
        return new ReactiveJwtAuthenticationConverterAdapter(delegate);
    }

    @Bean
    public SecurityWebFilterChain springSecurityFilterChain(
            ServerHttpSecurity http,
            Converter<Jwt, Mono<AbstractAuthenticationToken>> keycloakJwtAuthenticationConverter) {
        return http
                .csrf(ServerHttpSecurity.CsrfSpec::disable)
                .authorizeExchange(exchanges -> exchanges
                        .pathMatchers("/actuator/**", "/v3/api-docs/**", "/swagger-ui/**").permitAll()
                        .pathMatchers(HttpMethod.POST, "/document-service/api/documents/upload")
                            .hasAnyRole("ADMIN")
                        .pathMatchers(
                                "/ticket-service/api/tickets/overview",
                                "/ticket-service/api/tickets/recent",
                                "/ticket-service/api/tickets/search"
                        ).hasAnyRole("ADMIN", "AGENT")

                        .pathMatchers(
                                HttpMethod.PUT,
                                "/ticket-service/api/tickets/*/status",
                                "/ticket-service/api/tickets/*/assignee"
                        ).hasAnyRole("ADMIN", "AGENT")

                        // Customer + Staff ticket endpoints
                        .pathMatchers(
                                HttpMethod.POST,
                                "/ticket-service/api/tickets/*/reply"
                        ).hasAnyRole("ADMIN", "AGENT","CUSTOMER")

                        .pathMatchers(
                                HttpMethod.POST,
                                "/ticket-service/api/tickets"
                        ).hasAnyRole("CUSTOMER")
                        .pathMatchers(
                                HttpMethod.GET,
                                "/ticket-service/api/tickets",
                                "/ticket-service/api/tickets/*",
                                "/ticket-service/api/tickets/*/messages",
                                "/ticket-service/api/tickets/customers/*/summary"
                        ).hasAnyRole("ADMIN", "AGENT", "CUSTOMER")
                        .pathMatchers("/ticket-service/**")
                        .hasAnyRole("ADMIN", "AGENT")
                        .pathMatchers("/ai-service/**")
                        .hasAnyRole("ADMIN", "AGENT")
                        .anyExchange().authenticated()
                )
                .oauth2ResourceServer(oauth2 -> oauth2
                        .jwt(jwt -> jwt.jwtAuthenticationConverter(keycloakJwtAuthenticationConverter)))
                .build();
    }
}