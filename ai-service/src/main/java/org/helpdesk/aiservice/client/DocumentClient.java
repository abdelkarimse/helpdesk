package org.helpdesk.aiservice.client;

import org.helpdesk.aiservice.client.DocumentViews.DocumentView;
import org.helpdesk.aiservice.client.DocumentViews.KnowledgeBaseStatsView;
import org.helpdesk.aiservice.client.DocumentViews.UpdateIndexingStatusRequest;
import org.springframework.cloud.openfeign.FeignClient;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestParam;

import java.util.List;

@FeignClient(
        name = "document-service",
        path = "/api/documents",
        configuration = HelpdeskFeignConfiguration.class)
public interface DocumentClient {

    @PutMapping("/{id}/indexing-status")
    DocumentView updateIndexingStatus(
            @PathVariable("id") Long id,
            @RequestBody UpdateIndexingStatusRequest request);

    @GetMapping("/{id}")
    DocumentView getById(@PathVariable("id") Long id);

    @GetMapping
    List<DocumentView> list(@RequestParam(name = "status", required = false) String status);

    @GetMapping("/stats")
    KnowledgeBaseStatsView stats();
}
