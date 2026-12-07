package org.helpdesk.aiservice.config;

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
    public OpenAPI aiServiceOpenApi(@Value("${server.port:8083}") int port) {
        return new OpenAPI()
                .info(new Info()
                        .title("Helpdesk AI Service API")
                        .version("v1")
                        .description("RAG chat, ticket analysis and operations briefings, rendered as Markdown, HTML or plain text"))
                .servers(List.of(
                        new Server().url("http://localhost:" + port).description("Direct"),
                        new Server().url("http://localhost:8080/api/ai-service").description("Gateway")));
    }
}
