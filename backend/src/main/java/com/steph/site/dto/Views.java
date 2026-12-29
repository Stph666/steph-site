package com.steph.site.dto;

import java.time.LocalDateTime;
import java.util.List;

public final class Views {
    private Views() {
    }

    public record UserView(Long id, String username, String role) {
    }

    public record TagItem(Long id, String name, String slug, boolean primary) {
    }

    public record EntrySummary(
            Long id,
            String type,
            String slug,
            String title,
            String summary,
            String status,
            String visibility,
            boolean featured,
            String coverUrl,
            String projectUrl,
            String repoUrl,
            String fragmentKind,
            Long lockVersion,
            List<TagItem> tags,
            LocalDateTime publishedAt,
            LocalDateTime createdAt,
            LocalDateTime updatedAt
    ) {
    }

    public record EntryDetail(
            Long id,
            String type,
            String slug,
            String title,
            String summary,
            String contentMd,
            String status,
            String visibility,
            boolean featured,
            String coverUrl,
            String projectUrl,
            String repoUrl,
            String fragmentKind,
            Long lockVersion,
            int readingTimeMinutes,
            List<TagItem> tags,
            LocalDateTime publishedAt,
            LocalDateTime createdAt,
            LocalDateTime updatedAt
    ) {
    }

    public record RevisionSummary(
            Long id,
            Long entryId,
            String title,
            String summary,
            String status,
            String visibility,
            LocalDateTime createdAt
    ) {
    }

    public record RevisionDetail(
            Long id,
            Long entryId,
            String title,
            String summary,
            String contentMd,
            String status,
            String visibility,
            String coverUrl,
            String projectUrl,
            String repoUrl,
            String fragmentKind,
            List<String> tags,
            String primaryTag,
            LocalDateTime createdAt
    ) {
    }

    public record PreviewTokenResponse(String token, String previewUrl, LocalDateTime expiresAt) {
    }

    public record AdminCounts(long all, long blog, long project, long fragment, long page, long draft, long privateCount, long trash) {
    }

    public record MediaView(
            Long id,
            String fileName,
            String url,
            String thumbUrl,
            String mime,
            Long sizeBytes,
            Integer width,
            Integer height,
            LocalDateTime createdAt
    ) {
    }
}
