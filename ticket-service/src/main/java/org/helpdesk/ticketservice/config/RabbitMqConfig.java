package org.helpdesk.ticketservice.config;

import org.springframework.amqp.core.*;
import org.springframework.amqp.support.converter.JacksonJsonMessageConverter;
import org.springframework.amqp.support.converter.MessageConverter;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

@Configuration
public class RabbitMqConfig {

    public static final String EXCHANGE = "helpdesk.exchange";
    public static final String TICKET_CREATED_QUEUE = "ticket.created.queue";
    public static final String TICKET_TRIAGED_QUEUE = "ticket.triaged.queue";

    @Bean
    public TopicExchange helpdeskExchange() {
        return new TopicExchange(EXCHANGE);
    }

    @Bean
    public Queue ticketCreatedQueue() {
        return QueueBuilder.durable(TICKET_CREATED_QUEUE).build();
    }

    @Bean
    public Queue ticketTriagedQueue() {
        return QueueBuilder.durable(TICKET_TRIAGED_QUEUE).build();
    }

    @Bean
    public Binding bindTicketCreated(Queue ticketCreatedQueue, TopicExchange helpdeskExchange) {
        return BindingBuilder.bind(ticketCreatedQueue).to(helpdeskExchange).with("ticket.created");
    }

    @Bean
    public Binding bindTicketTriaged(Queue ticketTriagedQueue, TopicExchange helpdeskExchange) {
        return BindingBuilder.bind(ticketTriagedQueue).to(helpdeskExchange).with("ticket.triaged");
    }

    @Bean
    public MessageConverter jsonMessageConverter() {
        return new JacksonJsonMessageConverter();
    }
}