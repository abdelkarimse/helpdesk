package org.helpdesk.aiservice.tool;

import feign.FeignException;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.helpdesk.aiservice.client.TicketClient;
import org.helpdesk.aiservice.client.TicketViews.TicketPageView;
import org.springframework.ai.tool.annotation.Tool;
import org.springframework.ai.tool.annotation.ToolParam;
import org.springframework.stereotype.Component;

import static org.helpdesk.aiservice.tool.ToolSupport.clamp;
import static org.helpdesk.aiservice.tool.ToolSupport.rootMessage;
import static org.helpdesk.aiservice.tool.ToolSupport.trimmed;
import static org.helpdesk.aiservice.tool.ToolSupport.upper;

@Slf4j
@Component
@RequiredArgsConstructor
public class TicketLookupTool {

    private final TicketClient ticketClient;

    @Tool(name = "get_ticket_by_id",
            description = "Fetch the live record of a single support ticket by its numeric id: subject, description, "
                    + "status, priority, category, customer, assigned agent, suggested reply and the latest replies.")
    public String getTicketById(
            @ToolParam(description = "Numeric identifier of the ticket") Long ticketId) {
        if (ticketId == null) {
            return "A numeric ticket id is required.";
        }
        try {
            return TicketFormatter.detail(ticketClient.getById(ticketId));
        } catch (FeignException.NotFound e) {
            return "No ticket exists with id " + ticketId + ".";
        } catch (Exception e) {
            log.warn("Ticket lookup failed for #{}", ticketId, e);
            return "Unable to retrieve ticket #" + ticketId + ": " + rootMessage(e);
        }
    }

    @Tool(name = "get_ticket_conversation",
            description = "Fetch the full chronological message thread of a ticket, so the agent reply can continue "
                    + "the conversation without repeating what was already said.")
    public String getTicketConversation(
            @ToolParam(description = "Numeric identifier of the ticket") Long ticketId) {
        if (ticketId == null) {
            return "A numeric ticket id is required.";
        }
        try {
            return TicketFormatter.conversation(ticketId, ticketClient.getMessages(ticketId));
        } catch (FeignException.NotFound e) {
            return "No ticket exists with id " + ticketId + ".";
        } catch (Exception e) {
            log.warn("Ticket conversation lookup failed for #{}", ticketId, e);
            return "Unable to retrieve the conversation of ticket #" + ticketId + ": " + rootMessage(e);
        }
    }

    @Tool(name = "search_tickets",
            description = "Search tickets by free text and optional filters. Use it to find similar past incidents, "
                    + "duplicates, or every ticket matching a status, priority, category, customer or agent.")
    public String searchTickets(
            @ToolParam(required = false, description = "Free text matched against subject, description and category")
            String query,
            @ToolParam(required = false, description = "Filter by status: OPEN, IN_PROGRESS or SOLVED")
            String status,
            @ToolParam(required = false, description = "Filter by priority: LOW, MEDIUM or HIGH")
            String priority,
            @ToolParam(required = false, description = "Filter by category, for example BILLING or TECHNICAL")
            String category,
            @ToolParam(required = false, description = "Filter by customer identifier")
            String customerId,
            @ToolParam(required = false, description = "Filter by agent identifier, or 'unassigned' for the unclaimed queue")
            String assignedAgentId,
            @ToolParam(required = false, description = "Maximum number of tickets to return, 1 to 50, default 10")
            Integer limit) {
        int size = clamp(limit, 1, 50, 10);
        try {
            TicketPageView page = ticketClient.search(
                    trimmed(query), upper(status), upper(priority), trimmed(category),
                    trimmed(customerId), trimmed(assignedAgentId), 0, size);

            String heading = "**Search results** (" + page.totalElements() + " matching ticket(s), showing "
                    + page.content().size() + ")";
            return TicketFormatter.summaries(heading, page.content());
        } catch (Exception e) {
            log.warn("Ticket search failed", e);
            return "Unable to search tickets: " + rootMessage(e);
        }
    }

    @Tool(name = "get_customer_ticket_history",
            description = "Fetch the support history of one customer: volume, unresolved count, category breakdown and "
                    + "most recent tickets. Use it to detect repeat issues and frustrated customers.")
    public String getCustomerTicketHistory(
            @ToolParam(description = "Customer identifier as stored on the ticket") String customerId,
            @ToolParam(required = false, description = "How many recent tickets to include, 1 to 20, default 5")
            Integer recentLimit) {
        String customer = trimmed(customerId);
        if (customer == null) {
            return "A customer identifier is required.";
        }
        try {
            return TicketFormatter.customerSummary(
                    ticketClient.getCustomerSummary(customer, clamp(recentLimit, 1, 20, 5)));
        } catch (Exception e) {
            log.warn("Customer history lookup failed for {}", customer, e);
            return "Unable to retrieve the history of customer " + customer + ": " + rootMessage(e);
        }
    }

    @Tool(name = "get_recent_tickets",
            description = "List the most recently created tickets across the whole helpdesk, newest first.")
    public String getRecentTickets(
            @ToolParam(required = false, description = "How many tickets to return, 1 to 50, default 10")
            Integer limit) {
        try {
            return TicketFormatter.summaries(
                    "**Most recent tickets**", ticketClient.getRecent(clamp(limit, 1, 50, 10)));
        } catch (Exception e) {
            log.warn("Recent ticket lookup failed", e);
            return "Unable to retrieve recent tickets: " + rootMessage(e);
        }
    }
}
