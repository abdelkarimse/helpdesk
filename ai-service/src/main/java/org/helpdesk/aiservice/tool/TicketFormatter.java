package org.helpdesk.aiservice.tool;

import org.helpdesk.aiservice.client.TicketViews.CustomerSummaryView;
import org.helpdesk.aiservice.client.TicketViews.TicketDetail;
import org.helpdesk.aiservice.client.TicketViews.TicketMessageView;
import org.helpdesk.aiservice.client.TicketViews.TicketOverviewView;
import org.helpdesk.aiservice.client.TicketViews.TicketSummaryView;

import java.util.List;

import static org.helpdesk.aiservice.tool.ToolSupport.countTable;
import static org.helpdesk.aiservice.tool.ToolSupport.row;
import static org.helpdesk.aiservice.tool.ToolSupport.text;
import static org.helpdesk.aiservice.tool.ToolSupport.truncate;

public final class TicketFormatter {

    private TicketFormatter() {
    }

    public static String detail(TicketDetail ticket) {
        StringBuilder out = new StringBuilder();
        out.append("### Ticket #").append(ticket.id()).append(" - ").append(text(ticket.subject())).append("\n\n");
        out.append("| Field | Value |\n|---|---|\n");
        row(out, "Status", ticket.status());
        row(out, "Priority", ticket.priority());
        row(out, "Category", ticket.category());
        row(out, "Customer", ticket.customerId());
        row(out, "Assigned agent", ticket.assignedAgentId());
        row(out, "Created", ticket.createdAt());
        row(out, "Last update", ticket.updatedAt());
        row(out, "Messages", ticket.messages() == null ? 0 : ticket.messages().size());

        out.append("\n**Customer description**\n\n").append(text(ticket.description())).append('\n');

        if (ticket.suggestedReply() != null && !ticket.suggestedReply().isBlank()) {
            out.append("\n**Existing AI suggested reply**\n\n").append(ticket.suggestedReply()).append('\n');
        }

        List<TicketMessageView> messages = ticket.messages();
        if (messages != null && !messages.isEmpty()) {
            out.append("\n**Latest replies**\n\n");
            messages.stream()
                    .skip(Math.max(0, messages.size() - 3))
                    .forEach(message -> out.append("- [").append(text(message.createdAt())).append("] ")
                            .append(text(message.senderRole())).append(" ").append(text(message.senderId()))
                            .append(": ").append(truncate(message.content(), 400)).append('\n'));
        }
        return out.toString();
    }

    public static String conversation(Long ticketId, List<TicketMessageView> messages) {
        if (messages == null || messages.isEmpty()) {
            return "Ticket #" + ticketId + " has no replies yet.";
        }
        StringBuilder out = new StringBuilder("### Conversation for ticket #").append(ticketId).append("\n\n");
        messages.forEach(message -> out
                .append("**").append(text(message.senderRole())).append(" / ").append(text(message.senderId()))
                .append("** _at ").append(text(message.createdAt())).append("_\n\n")
                .append(truncate(message.content(), 1200)).append("\n\n"));
        return out.toString();
    }

    public static String summaries(String heading, List<TicketSummaryView> tickets) {
        if (tickets == null || tickets.isEmpty()) {
            return heading + "\n\n_No matching tickets._";
        }
        StringBuilder out = new StringBuilder(heading).append("\n\n")
                .append("| # | Subject | Status | Priority | Category | Customer | Agent | Age (h) |\n")
                .append("|---:|---|---|---|---|---|---|---:|\n");
        tickets.forEach(ticket -> out.append("| ").append(ticket.id())
                .append(" | ").append(truncate(ticket.subject(), 70))
                .append(" | ").append(text(ticket.status()))
                .append(" | ").append(text(ticket.priority()))
                .append(" | ").append(text(ticket.category()))
                .append(" | ").append(text(ticket.customerId()))
                .append(" | ").append(text(ticket.assignedAgentId()))
                .append(" | ").append(text(ticket.ageHours()))
                .append(" |\n"));
        return out.toString();
    }

    public static String overview(TicketOverviewView overview) {
        StringBuilder out = new StringBuilder("### Helpdesk ticket overview\n\n");
        out.append("| Metric | Value |\n|---|---:|\n");
        row(out, "Total tickets", overview.total());
        row(out, "Open", overview.open());
        row(out, "In progress", overview.inProgress());
        row(out, "Solved", overview.solved());
        row(out, "Unassigned", overview.unassigned());
        row(out, "High priority backlog", overview.highPriorityBacklog());
        row(out, "Stale over " + overview.staleThresholdHours() + "h", overview.staleBacklog());
        row(out, "Resolution rate %", overview.resolutionRate());
        row(out, "Avg resolution hours", overview.averageResolutionHours());
        row(out, "Generated at", overview.generatedAt());

        out.append("\n**By status**\n\n").append(countTable("Status", overview.byStatus(), overview.total()));
        out.append("\n**By priority**\n\n").append(countTable("Priority", overview.byPriority(), overview.total()));
        out.append("\n**By category**\n\n").append(countTable("Category", overview.byCategory(), overview.total()));
        out.append('\n').append(summaries("**Oldest unresolved tickets**", overview.oldestUnresolved()));
        return out.toString();
    }

    public static String customerSummary(CustomerSummaryView summary) {
        StringBuilder out = new StringBuilder("### Customer ").append(text(summary.customerId())).append("\n\n");
        out.append("| Metric | Value |\n|---|---:|\n");
        row(out, "Total tickets", summary.total());
        row(out, "Unresolved", summary.unresolved());
        row(out, "Solved", summary.solved());
        row(out, "First ticket", summary.firstTicketAt());
        row(out, "Latest ticket", summary.lastTicketAt());
        out.append("\n**By category**\n\n").append(countTable("Category", summary.byCategory(), summary.total()));
        out.append('\n').append(summaries("**Recent tickets**", summary.recentTickets()));
        return out.toString();
    }
}
