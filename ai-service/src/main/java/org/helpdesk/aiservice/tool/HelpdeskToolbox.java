package org.helpdesk.aiservice.tool;

import org.springframework.stereotype.Component;

@Component
public class HelpdeskToolbox {

    private final Object[] tools;

    public HelpdeskToolbox(
            TicketLookupTool ticketLookupTool,
            TicketAnalyticsTool ticketAnalyticsTool,
            KnowledgeBaseTool knowledgeBaseTool) {
        this.tools = new Object[] {ticketLookupTool, ticketAnalyticsTool, knowledgeBaseTool};
    }

    public Object[] tools() {
        return tools.clone();
    }
}
