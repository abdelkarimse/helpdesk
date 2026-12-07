package org.helpdesk.aiservice;

import org.junit.jupiter.api.Test;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.TestPropertySource;

@SpringBootTest
@TestPropertySource(properties = {
        "spring.ai.anthropic.api-key=test-key",
        "spring.ai.vectorstore.qdrant.initialize-schema=false",
        "spring.cloud.config.enabled=false",
        "eureka.client.enabled=false",
        "app.storage.s3.access-key=test-access-key",
        "app.storage.s3.secret-key=test-secret-key",
        "spring.rabbitmq.listener.simple.auto-startup=false",
        "spring.rabbitmq.listener.direct.auto-startup=false"
})
class AiServiceApplicationTests {

    @Test
    void contextLoads() {
    }

}
