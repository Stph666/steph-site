package com.steph.site.common;

import java.net.URI;
import java.text.Normalizer;
import java.util.Locale;
import java.util.UUID;

public final class SlugUtils {

    private SlugUtils() {
    }

    public static String toSlug(String raw) {
        String s = raw == null ? "" : Normalizer.normalize(raw, Normalizer.Form.NFKC).toLowerCase(Locale.ROOT).trim();
        String cleaned = s.replaceAll("[\\s_]+", "-").replaceAll("[^\\p{L}\\p{N}\\-]", "");
        cleaned = cleaned.replaceAll("-{2,}", "-").replaceAll("^-|-$", "");
        if (cleaned.isEmpty()) {
            cleaned = "entry-" + UUID.randomUUID().toString().replace("-", "").substring(0, 8);
        }
        if (cleaned.length() > 160) {
            cleaned = cleaned.substring(0, 160).replaceAll("-+$", "");
        }
        return cleaned;
    }

    public static String tagSlug(String name) {
        String slug = toSlug(name);
        if (slug.startsWith("entry-")) {
            // Non-transliterable symbols-only tag names still get a deterministic slug from hashCode
            slug = "tag-" + Integer.toHexString(Math.abs(name.hashCode()));
        }
        return slug.length() > 90 ? slug.substring(0, 90).replaceAll("-+$", "") : slug;
    }

    public static String normalizeTagName(String name) {
        String n = Normalizer.normalize(name == null ? "" : name, Normalizer.Form.NFC).trim().replaceAll("\\s+", " ");
        if (n.isEmpty()) {
            return null;
        }
        if (n.length() > 32) {
            n = n.substring(0, 32).trim();
        }
        return n;
    }

    public static String normalizeImageUrlOrThrow(String url, String fieldLabel) {
        if (url == null || url.isBlank()) {
            return null;
        }
        String u = url.trim();
        if (u.startsWith("/uploads/") && u.length() <= 600 && !u.contains("..")) {
            return u;
        }
        return normalizeUrlOrThrow(u, fieldLabel);
    }

    public static String normalizeUrlOrThrow(String url, String fieldLabel) {
        if (url == null || url.isBlank()) {
            return null;
        }
        String u = url.trim();
        if (u.length() > 600) {
            throw BusinessException.badRequest("INVALID_URL", fieldLabel + " 长度不能超过 600 字符");
        }
        try {
            URI uri = URI.create(u);
            String scheme = uri.getScheme();
            if (scheme == null || (!scheme.equalsIgnoreCase("http") && !scheme.equalsIgnoreCase("https")) || uri.getHost() == null) {
                throw new IllegalArgumentException("bad scheme");
            }
            return u;
        } catch (Exception e) {
            throw BusinessException.badRequest("INVALID_URL", fieldLabel + " 必须是合法的 http:// 或 https:// 链接");
        }
    }
}
