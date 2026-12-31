package com.steph.site.unit;

import com.steph.site.common.BusinessException;
import com.steph.site.common.SlugUtils;
import com.steph.site.service.EntryService;
import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.*;

class EntryRulesUnitTest {

    @Test
    void readingMinutesCountsCjkAndLatinWordsAndReturnsZeroForEmpty() {
        assertEquals(0, EntryService.estimateReadingMinutes(null));
        assertEquals(0, EntryService.estimateReadingMinutes("  \n\n "));
        assertEquals(0, EntryService.estimateReadingMinutes("。。。！！！"));

        String english200Words = String.join(" ", java.util.Collections.nCopies(200, "word"));
        assertEquals(1, EntryService.estimateReadingMinutes(english200Words));

        String cjk1200 = "中".repeat(1200);
        assertEquals(4, EntryService.estimateReadingMinutes(cjk1200));
    }

    @Test
    void tagNameNormalizationTrimsCollapsesAndLimitsLength() {
        assertEquals("Spring Boot", SlugUtils.normalizeTagName("  Spring   Boot  "));
        assertNull(SlugUtils.normalizeTagName("   "));
        assertEquals(32, SlugUtils.normalizeTagName("a".repeat(50)).length());
    }

    @Test
    void urlValidationAllowsOnlyHttpAndHttpsWithHost() {
        assertNull(SlugUtils.normalizeUrlOrThrow("", "项目地址"));
        assertEquals("https://github.com/example/repo",
                SlugUtils.normalizeUrlOrThrow(" https://github.com/example/repo ", "仓库地址"));
        assertThrows(BusinessException.class, () ->
                SlugUtils.normalizeUrlOrThrow("javascript:alert(1)", "仓库地址"));
        assertThrows(BusinessException.class, () ->
                SlugUtils.normalizeUrlOrThrow("ftp://example.com/file", "仓库地址"));
        assertThrows(BusinessException.class, () ->
                SlugUtils.normalizeUrlOrThrow("not-a-url", "仓库地址"));
    }
}
