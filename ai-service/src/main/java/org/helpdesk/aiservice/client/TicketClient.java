package org.helpdesk.aiservice.client;

import org.helpdesk.aiservice.client.TicketViews.CustomerSummaryView;
import org.helpdesk.aiservice.client.TicketViews.TicketDetail;
import org.helpdesk.aiservice.client.TicketViews.TicketMessageView;
import org.helpdesk.aiservice.client.TicketViews.TicketOverviewView;
import org.helpdesk.aiservice.client.TicketViews.TicketPageView;
import org.helpdesk.aiservice.client.TicketViews.TicketSummaryView;
import org.springframework.cloud.openfeign.FeignClient;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestParam;

import java.util.List;

@FeignClient(
        name = "ticket-service",
        path = "/api/tickets",
        configuration = HelpdeskFeignConfiguration.class)
public interface TicketClient {

    @GetMapping("/{id}")
    TicketDetail getById(@PathVariable("id") Long id);

    @GetMapping("/{id}/messages")
    List<TicketMessageView> getMessages(@PathVariable("id") Long id);

    @GetMapping("/search")
    TicketPageView search(
            @RequestParam(name = "q", required = false) String keyword,
            @RequestParam(name = "status", required = false) String status,
            @RequestParam(name = "priority", required = false) String priority,
            @RequestParam(name = "category", required = false) String category,
            @RequestParam(name = "customerId", required = false) String customerId,
            @RequestParam(name = "assignedAgentId", required = false) String assignedAgentId,
            @RequestParam(name = "page") int page,
            @RequestParam(name = "size") int size);

    @GetMapping("/recent")
    List<TicketSummaryView> getRecent(@RequestParam(name = "limit") int limit);

    @GetMapping("/overview")
    TicketOverviewView getOverview(
            @RequestParam(name = "staleThresholdHours") int staleThresholdHours,
            @RequestParam(name = "oldestLimit") int oldestLimit);

    @GetMapping("/customers/{customerId}/summary")
    CustomerSummaryView getCustomerSummary(
            @PathVariable("customerId") String customerId,
            @RequestParam(name = "recentLimit") int recentLimit);
}
