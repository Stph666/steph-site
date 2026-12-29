package com.steph.site.unit;

import com.steph.site.common.BusinessException;
import com.steph.site.common.SlugUtils;
import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.*;

class SlugUtilsTest {

    @Test
    void rejectsJavascriptDataAndFtpUrls() {
        assertThrows(BusinessException.class, () -> SlugUtils.normalizeUrlOrThrow("javascript:alert(1)", "链接"));
        assertThrows(BusinessException.class, () -> SlugUtils.normalizeUrlOrThrow("JavaScript:alert(1)", "链接"));
        assertThrows(BusinessException.class, () -> SlugUtils.normalizeUrlOrThrow("data:text/html,<script>alert(1)</script>", "链接"));
        assertThrows(BusinessException.class, () -> SlugUtils.normalizeUrlOrThrow("ftp://example.com/x", "链接"));
        assertNull(SlugUtils.normalizeUrlOrThrow("  ", "链接"));
        assertEquals("https://github.com/Stph666", SlugUtils.normalizeUrlOrThrow(" https://github.com/Stph666 ", "链接"));
    }

    @Test
    void allowsOnlySafeLocalUploadPathsForCover() {
        assertEquals("/uploads/2026/12/abc.jpg", SlugUtils.normalizeImageUrlOrThrow("/uploads/2026/12/abc.jpg", "封面"));
        assertThrows(BusinessException.class, () -> SlugUtils.normalizeImageUrlOrThrow("/uploads/../../.env", "封面"));
        assertThrows(BusinessException.class, () -> SlugUtils.normalizeImageUrlOrThrow("javascript:alert(1)", "封面"));
        assertThrows(BusinessException.class, () -> SlugUtils.normalizeImageUrlOrThrow("/admin/internal", "封面"));
    }

    @Test
    void slugKeepsCjkAndNormalizesSpaces() {
        assertEquals("spring-boot-入门", SlugUtils.toSlug("Spring Boot 入门"));
        assertEquals("hello-world", SlugUtils.toSlug("Hello, World!"));
    }
}
