package org.helpdesk.aiservice.config;

import java.net.http.HttpClient;
import java.time.Duration;

import org.springframework.ai.anthropic.api.AnthropicApi;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.client.JdkClientHttpRequestFactory;
import org.springframework.web.client.RestClient;

/**
 * Dedicated HTTP client for the Anthropic Messages API.
 *
 * <p>Model calls must not share the application-wide {@code spring.http.client.read-timeout}.
 * With the {@code jdk} factory that timeout is a hard deadline over the whole exchange, and
 * when it fires Spring closes the response body stream mid-read. A completion that outlives
 * it therefore surfaces as a Jackson {@code UnexpectedEndOfInputException} ("expected close
 * marker for Object") instead of a timeout, which is neither retried nor legible. A single
 * generation can legitimately outlast a timeout sized for service-to-service calls, so it
 * gets its own client here.
 *
 * <p>HTTP/1.1 is pinned so that cancelling one exchange can never truncate another response
 * multiplexed onto the same HTTP/2 connection.
 *
 * <p>This bean replaces the one from Spring AI's {@code AnthropicChatAutoConfiguration},
 * which is declared {@code @ConditionalOnMissingBean}; every other
 * {@code spring.ai.anthropic.*} property keeps working as before.
 */
@Configuration
public class AnthropicClientConfig {

    @Bean
    public AnthropicApi anthropicApi(
            @Value("${spring.ai.anthropic.api-key}") String apiKey,
            @Value("${spring.ai.anthropic.base-url:" + AnthropicApi.DEFAULT_BASE_URL + "}") String baseUrl,
            @Value("${app.ai.anthropic.connect-timeout:10s}") Duration connectTimeout,
            @Value("${app.ai.anthropic.request-timeout:10m}") Duration requestTimeout) {

        HttpClient httpClient = HttpClient.newBuilder()
                .version(HttpClient.Version.HTTP_1_1)
                .connectTimeout(connectTimeout)
                .build();

        JdkClientHttpRequestFactory requestFactory = new JdkClientHttpRequestFactory(httpClient);
        requestFactory.setReadTimeout(requestTimeout);

        return AnthropicApi.builder()
                .apiKey(apiKey)
                .baseUrl(baseUrl)
                .restClientBuilder(RestClient.builder().requestFactory(requestFactory))
                .build();
    }
}
