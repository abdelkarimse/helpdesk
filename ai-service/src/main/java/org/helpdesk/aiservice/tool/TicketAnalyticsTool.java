package org.helpdesk.aiservice.tool;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.helpdesk.aiservice.client.TicketClient;
import org.helpdesk.aiservice.client.TicketViews.TicketOverviewView;
import org.helpdesk.aiservice.client.TicketViews.TicketPageView;
import org.springframework.ai.tool.annotation.Tool;
import org.springframework.ai.tool.annotation.ToolParam;
import org.springframework.stereotype.Component;

import java.util.Map;

import static org.helpdesk.aiservice.tool.ToolSupport.clamp;
import static org.helpdesk.aiservice.tool.ToolSupport.rootMessage;
import static org.helpdesk.aiservice.tool.ToolSupport.trimmed;
import static org.helpdesk.aiservice.tool.ToolSupport.upper;

@Slf4j
@Component
@RequiredArgsConstructor
public class TicketAnalyticsTool {

    private final TicketClient ticketClient;

    @Tool(name = "get_ticket_overview",
            description = "Fetch aggregated helpdesk KPIs: totals per status, priority and category, unassigned and "
                    + "stale backlog, resolution rate, average resolution time and the oldest unresolved tickets. "
                    + "Use it for dashboards, daily briefings and any 'how are we doing' question.")
    public String getTicketOverview(
            @ToolParam(required = false, description = "Hours after which an unresolved ticket counts as stale, default 24")
            Integer staleThresholdHours,
            @ToolParam(required = false, description = "How many oldest unresolved tickets to include, 1 to 20, default 5")
            Integer oldestLimit) {
        try {
            TicketOverviewView overview = ticketClient.getOverview(
                    clamp(staleThresholdHours, 1, 8760, 24), clamp(oldestLimit, 1, 20, 5));
            return TicketFormatter.overview(overview);
        } catch (Exception e) {
            log.warn("Ticket overview lookup failed", e);
            return "Unable to retrieve the ticket overview: " + rootMessage(e);
        }
    }

    @Tool(name = "get_backlog_hotspots",
            description = "Identify where the unresolved backlog is concentrated: busiest categories, highest "
                    + "priorities and the oldest tickets still waiting for an answer.")
    public String getBacklogHotspots(
            @ToolParam(required = false, description = "Hours after which an unresolved ticket counts as stale, default 24")
            Integer staleThresholdHours) {
        try {
            TicketOverviewView overview = ticketClient.getOverview(
                    clamp(staleThresholdHours, 1, 8760, 24), 10);

            long unresolved = overview.open() + overview.inProgress();
            StringBuilder out = new StringBuilder("### Backlog hotspots\n\n");
            out.append("| Metric | Value |\n|---|---:|\n");
            ToolSupport.row(out, "Unresolved tickets", unresolved);
            ToolSupport.row(out, "Unassigned", overview.unassigned());
            ToolSupport.row(out, "High priority unresolved", overview.highPriorityBacklog());
            ToolSupport.row(out, "Stale over " + overview.staleThresholdHours() + "h", overview.staleBacklog());

            Map<String, Long> byCategory = overview.byCategory();
            out.append("\n**Volume per category**\n\n")
                    .append(ToolSupport.countTable("Category", byCategory, overview.total()));
            out.append('\n').append(TicketFormatter.summaries(
                    "**Oldest unresolved tickets**", overview.oldestUnresolved()));
            return out.toString();
        } catch (Exception e) {
            log.warn("Backlog hotspot lookup failed", e);
            return "Unable to compute backlog hotspots: " + rootMessage(e);
        }
    }

    @Tool(name = "get_agent_workload",
            description = "Show the current queue of one agent, or the unclaimed queue when the agent id is "
                    + "'unassigned'. Use it before recommending an assignment.")
    public String getAgentWorkload(
            @ToolParam(description = "Agent identifier, or 'unassigned' for tickets with no owner") String agentId,
            @ToolParam(required = false, description = "Maximum number of tickets to list, 1 to 50, default 15")
            Integer limit) {
        String agent = trimmed(agentId);
        if (agent == null) {
            return "An agent identifier is required, use 'unassigned' for the unclaimed queue.";
        }
        try {
            TicketPageView open = ticketClient.search(
                    null, "OPEN", null, null, null, agent, 0, clamp(limit, 1, 50, 15));
            TicketPageView inProgress = ticketClient.search(
                    null, "IN_PROGRESS", null, null, null, agent, 0, clamp(limit, 1, 50, 15));

            StringBuilder out = new StringBuilder("### Workload for ").append(agent).append("\n\n");
            out.append("| Queue | Tickets |\n|---|---:|\n");
            ToolSupport.row(out, "Open", open.totalElements());
            ToolSupport.row(out, "In progress", inProgress.totalElements());
            out.append('\n').append(TicketFormatter.summaries("**Open**", open.content()));
            out.append("\n\n").append(TicketFormatter.summaries("**In progress**", inProgress.content()));
            return out.toString();
        } catch (Exception e) {
            log.warn("Agent workload lookup failed for {}", agent, e);
            return "Unable to retrieve the workload of " + agent + ": " + rootMessage(e);
        }
    }

    @Tool(name = "count_tickets",
            description = "Count tickets matching optional filters without listing them. Use it for precise numeric "
                    + "answers such as 'how many high priority billing tickets are still open'.")
    public String countTickets(
            @ToolParam(required = false, description = "Free text matched against subject, description and category")
            String query,
            @ToolParam(required = false, description = "Filter by status: OPEN, IN_PROGRESS or SOLVED") String status,
            @ToolParam(required = false, description = "Filter by priority: LOW, MEDIUM or HIGH") String priority,
            @ToolParam(required = false, description = "Filter by category") String category,
            @ToolParam(required = false, description = "Filter by customer identifier") String customerId) {
        try {
            TicketPageView page = ticketClient.search(
                    trimmed(query), upper(status), upper(priority), trimmed(category), trimmed(customerId), null, 0, 1);
            return "Matching tickets: " + page.totalElements();
        } catch (Exception e) {
            log.warn("Ticket count failed", e);
            return "Unable to count tickets: " + rootMessage(e);
        }
    }
}
