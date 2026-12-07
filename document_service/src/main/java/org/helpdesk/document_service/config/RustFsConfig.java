package org.helpdesk.document_service.config;

import io.minio.MinioClient;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

import java.time.Duration;

@Configuration
public class RustFsConfig {

    @Bean
    public MinioClient minioClient(
            @Value("${app.storage.s3.endpoint:http://localhost:9010}") String endpoint,
            @Value("${app.storage.s3.access-key}") String accessKey,
            @Value("${app.storage.s3.secret-key}") String secretKey,
            @Value("${app.storage.s3.connect-timeout:10s}") Duration connectTimeout,
            @Value("${app.storage.s3.write-timeout:120s}") Duration writeTimeout,
            @Value("${app.storage.s3.read-timeout:60s}") Duration readTimeout) {

        MinioClient client = MinioClient.builder()
                .endpoint(endpoint)
                .credentials(accessKey, secretKey)
                .build();

        client.setTimeout(connectTimeout.toMillis(), writeTimeout.toMillis(), readTimeout.toMillis());
        return client;
    }
}
