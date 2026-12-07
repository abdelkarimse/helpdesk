package org.helpdesk.document_service;

import org.helpdesk.document_service.controller.DocumentController;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.TestPropertySource;

import static org.junit.jupiter.api.Assertions.assertNotNull;

@SpringBootTest
@TestPropertySource(properties = {
        "spring.datasource.url=jdbc:h2:mem:documents;MODE=PostgreSQL;DB_CLOSE_DELAY=-1",
        "spring.datasource.driver-class-name=org.h2.Driver",
        "spring.datasource.username=sa",
        "spring.datasource.password=",
        "spring.cloud.config.enabled=false",
        "eureka.client.enabled=false",
        "app.storage.s3.access-key=test-access-key",
        "app.storage.s3.secret-key=test-secret-key"
})
class DocumentServiceApplicationTests {

    @Autowired
    private DocumentController documentController;

    @Test
    void contextLoads() {
        assertNotNull(documentController);
    }
}
