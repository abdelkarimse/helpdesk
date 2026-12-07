package org.helpdesk.document_service.config;

import org.springframework.amqp.core.*;
import org.springframework.amqp.support.converter.Jackson2JsonMessageConverter;
import org.springframework.amqp.support.converter.MessageConverter;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

@Configuration
public class RabbitMqConfig {

    public static final String EXCHANGE = "helpdesk.exchange";
    public static final String DOCUMENT_UPLOADED_QUEUE = "document.uploaded.queue";

    @Bean
    public TopicExchange helpdeskExchange() {
        return new TopicExchange(EXCHANGE);
    }

    @Bean
    public Queue documentUploadedQueue() {
        return QueueBuilder.durable(DOCUMENT_UPLOADED_QUEUE).build();
    }

    @Bean
    public Binding bindDocumentUploaded(Queue documentUploadedQueue, TopicExchange helpdeskExchange) {
        return BindingBuilder.bind(documentUploadedQueue).to(helpdeskExchange).with("document.uploaded");
    }

    @Bean
    public MessageConverter jsonMessageConverter() {
        return new Jackson2JsonMessageConverter();
    }
}
