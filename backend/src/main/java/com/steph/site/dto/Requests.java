package com.steph.site.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.util.List;
import java.util.Map;

public final class Requests {
    private Requests() {
    }

    public record LoginRequest(
            @NotBlank @Size(max = 64) String username,
            @NotBlank @Size(max = 128) String password
    ) {
    }

    public record ChangePasswordRequest(
            @NotBlank String oldPassword,
            @NotBlank @Size(min = 10, max = 128, message = "长度须为 10 到 128 个字符") String newPassword
    ) {
    }

    public record CreateEntryRequest(
            @NotBlank String type,
            @Size(max = 255) String title,
            String slug,
            @Size(max = 600) String summary,
            String contentMd,
            String status,
            String visibility,
            Boolean featured,
            String coverUrl,
            String projectUrl,
            String repoUrl,
            String fragmentKind,
            List<String> tags,
            String primaryTag,
            Boolean saveSnapshot
    ) {
    }

    public record UpdateEntryRequest(
            @NotNull Long lockVersion,
            String type,
            @Size(max = 255) String title,
            String slug,
            @Size(max = 600) String summary,
            String contentMd,
            String status,
            String visibility,
            Boolean featured,
            String coverUrl,
            String projectUrl,
            String repoUrl,
            String fragmentKind,
            List<String> tags,
            String primaryTag,
            Boolean saveSnapshot
    ) {
    }

    public record RestoreRevisionRequest(@NotNull Long lockVersion) {
    }

    public record TagUpdateRequest(@NotBlank @Size(max = 32) String name) {
    }

    public record SettingsUpdateRequest(Map<String, String> settings) {
    }
}
