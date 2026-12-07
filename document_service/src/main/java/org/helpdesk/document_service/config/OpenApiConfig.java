package org.helpdesk.document_service.config;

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
    public OpenAPI documentServiceOpenApi(@Value("${server.port:8082}") int port) {
        return new OpenAPI()
                .info(new Info()
                        .title("Helpdesk Document Service API")
                        .version("v1")
                        .description("Knowledge base uploads, object storage and indexing lifecycle (UPLOADED, INDEXED, FAILED)"))
                .servers(List.of(
                        new Server().url("http://localhost:" + port).description("Direct"),
                        new Server().url("http://localhost:8080/api/document-service").description("Gateway")));
    }
}
