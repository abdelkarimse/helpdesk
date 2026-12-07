package org.helpdesk.ticketservice.dto;

import org.helpdesk.ticketservice.enums.TicketPriority;

public record PriorityCount(TicketPriority priority, Long count) {}
