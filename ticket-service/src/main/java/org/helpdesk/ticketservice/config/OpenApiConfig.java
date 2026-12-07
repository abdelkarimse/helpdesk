package org.helpdesk.ticketservice.config;

import io.swagger.v3.oas.models.OpenAPI;
import io.swagger.v3.oas.models.info.Info;
import io.swagger.v3.oas.models.servers.Server;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

import java.util.List;

@Configuration
public class OpenApiConfig {

    @Bean
    public OpenAPI ticketServiceOpenApi(@Value("${server.port:8081}") int port) {
        return new OpenAPI()
                .info(new Info()
                        .title("Helpdesk Ticket Service API")
                        .version("v1")
                        .description("Ticket lifecycle, search and analytics endpoints consumed by agents and the AI service"))
                .servers(List.of(
                        new Server().url("http://localhost:" + port).description("Direct"),
                        new Server().url("http://localhost:8080/api/ticket-service").description("Gateway")));
    }
}
