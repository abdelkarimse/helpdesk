package org.helpdesk.aiservice.tool;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.helpdesk.aiservice.client.DocumentClient;
import org.helpdesk.aiservice.client.DocumentViews.DocumentView;
import org.helpdesk.aiservice.client.DocumentViews.KnowledgeBaseStatsView;
import org.springframework.ai.document.Document;
import org.springframework.ai.tool.annotation.Tool;
import org.springframework.ai.tool.annotation.ToolParam;
import org.springframework.ai.vectorstore.SearchRequest;
import org.springframework.ai.vectorstore.VectorStore;
import org.springframework.stereotype.Component;

import java.util.List;

import static org.helpdesk.aiservice.tool.ToolSupport.clamp;
import static org.helpdesk.aiservice.tool.ToolSupport.rootMessage;
import static org.helpdesk.aiservice.tool.ToolSupport.text;
import static org.helpdesk.aiservice.tool.ToolSupport.truncate;
import static org.helpdesk.aiservice.tool.ToolSupport.upper;

@Slf4j
@Component
@RequiredArgsConstructor
public class KnowledgeBaseTool {

    private final VectorStore vectorStore;
    private final DocumentClient documentClient;

    @Tool(name = "search_knowledge_base",
            description = "Semantic search over the indexed company SOP and knowledge base documents. Use it to ground "
                    + "every procedural answer and always cite the returned source titles.")
    public String searchKnowledgeBase(
            @ToolParam(description = "Natural language description of the procedure or problem to look up") String query,
            @ToolParam(required = false, description = "How many passages to return, 1 to 10, default 4") Integer topK) {
        if (query == null || query.isBlank()) {
            return "A search query is required.";
        }
        try {
            List<Document> matches = vectorStore.similaritySearch(SearchRequest.builder()
                    .query(query)
                    .topK(clamp(topK, 1, 10, 4))
                    .build());

            if (matches == null || matches.isEmpty()) {
                return "No knowledge base passage matches \"" + query + "\".";
            }

            StringBuilder out = new StringBuilder("### Knowledge base matches for \"").append(query).append("\"\n\n");
            for (int index = 0; index < matches.size(); index++) {
                Document match = matches.get(index);
                out.append("**[").append(index + 1).append("] ")
                        .append(text(match.getMetadata().get("title")))
                        .append("** (document #").append(text(match.getMetadata().get("documentId"))).append(")\n\n")
                        .append(truncate(match.getText(), 1200)).append("\n\n");
            }
            return out.toString();
        } catch (Exception e) {
            log.warn("Knowledge base search failed for query {}", query, e);
            return "Unable to search the knowledge base: " + rootMessage(e);
        }
    }

    @Tool(name = "list_knowledge_documents",
            description = "List the knowledge base documents with their indexing status (UPLOADED, INDEXED, FAILED), "
                    + "so the agent knows which sources are actually searchable.")
    public String listKnowledgeDocuments(
            @ToolParam(required = false, description = "Optional status filter: UPLOADED, INDEXED or FAILED")
            String status) {
        try {
            List<DocumentView> documents = documentClient.list(upper(status));
            if (documents == null || documents.isEmpty()) {
                return "No knowledge base document matches that filter.";
            }
            StringBuilder out = new StringBuilder("### Knowledge base documents\n\n")
                    .append("| # | Title | File | Status | Chunks | Indexed at | Error |\n")
                    .append("|---:|---|---|---|---:|---|---|\n");
            documents.forEach(document -> out.append("| ").append(document.id())
                    .append(" | ").append(truncate(document.title(), 60))
                    .append(" | ").append(truncate(document.fileName(), 40))
                    .append(" | ").append(text(document.status()))
                    .append(" | ").append(text(document.chunkCount()))
                    .append(" | ").append(text(document.indexedAt()))
                    .append(" | ").append(truncate(document.indexError(), 80))
                    .append(" |\n"));
            return out.toString();
        } catch (Exception e) {
            log.warn("Knowledge document listing failed", e);
            return "Unable to list knowledge base documents: " + rootMessage(e);
        }
    }

    @Tool(name = "get_knowledge_base_health",
            description = "Report how healthy the knowledge base is: how many documents are indexed, still pending or "
                    + "failed, how many chunks are searchable and when the last successful indexing happened.")
    public String getKnowledgeBaseHealth() {
        try {
            KnowledgeBaseStatsView stats = documentClient.stats();
            StringBuilder out = new StringBuilder("### Knowledge base health\n\n");
            out.append("| Metric | Value |\n|---|---:|\n");
            ToolSupport.row(out, "Documents", stats.total());
            ToolSupport.row(out, "Searchable chunks", stats.indexedChunks());
            ToolSupport.row(out, "Last indexed at", stats.lastIndexedAt());
            out.append('\n').append(ToolSupport.countTable("Status", stats.byStatus(), stats.total()));

            if (stats.failed() != null && !stats.failed().isEmpty()) {
                out.append("\n**Failed documents**\n\n");
                stats.failed().forEach(document -> out.append("- #").append(document.id()).append(' ')
                        .append(text(document.title())).append(" - ")
                        .append(truncate(document.indexError(), 200)).append('\n'));
            }
            return out.toString();
        } catch (Exception e) {
            log.warn("Knowledge base health lookup failed", e);
            return "Unable to read the knowledge base health: " + rootMessage(e);
        }
    }
}
