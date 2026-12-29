package com.steph.site.config;

import org.springframework.boot.context.properties.ConfigurationProperties;

import java.util.List;

@ConfigurationProperties(prefix = "app")
public record AppProperties(
        String uploadDir,
        String publicWebUrl,
        String previewSecret,
        int previewTtlHours,
        String adminInitialUsername,
        String adminInitialPassword,
        List<String> allowedOrigins
) {
}
