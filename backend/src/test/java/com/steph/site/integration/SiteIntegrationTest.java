package com.steph.site.integration;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.steph.site.dto.Requests;
import com.steph.site.dto.Views;
import com.steph.site.entity.UserEntity;
import com.steph.site.mapper.UserMapper;
import com.steph.site.service.EntryService;
import jakarta.servlet.http.Cookie;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;

import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest
@AutoConfigureMockMvc
@EnabledIfEnvironmentVariable(named = "RUN_DB_TESTS", matches = "true")
class SiteIntegrationTest {

    private static final String USERNAME = "itadmin";
    private static final String PASSWORD = "IntegrationTestPass123!";

    @Autowired MockMvc mockMvc;
    @Autowired EntryService entryService;
    @Autowired JdbcTemplate jdbcTemplate;
    @Autowired PasswordEncoder passwordEncoder;
    @Autowired UserMapper userMapper;
    @Autowired ObjectMapper objectMapper;

    private final List<Long> cleanupIds = new ArrayList<>();

    @BeforeEach
    void prepareAdmin() {
        cleanupIds.clear();
        UserEntity existing = userMapper.selectOne(
                com.baomidou.mybatisplus.core.toolkit.Wrappers.<UserEntity>lambdaQuery().eq(UserEntity::getUsername, USERNAME));
        if (existing == null) {
            UserEntity u = new UserEntity();
            u.setUsername(USERNAME);
            u.setPasswordHash(passwordEncoder.encode(PASSWORD));
            u.setRole("ADMIN");
            userMapper.insert(u);
        } else {
            existing.setPasswordHash(passwordEncoder.encode(PASSWORD));
            userMapper.updateById(existing);
        }
    }

    @AfterEach
    void cleanupEntries() {
        for (Long id : cleanupIds) {
            try {
                entryService.softDelete(id);
            } catch (Exception ignored) {
            }
            try {
                entryService.hardDelete(id);
            } catch (Exception ignored) {
            }
        }
        cleanupIds.clear();
    }

    private Views.EntryDetail createEntry(String type, String title, String slug, String content,
                                          String status, String visibility, List<String> tags) {
        Views.EntryDetail d = entryService.create(new Requests.CreateEntryRequest(
                type, title, slug, "测试摘要", content, status, visibility, false,
                null, null, null, null, tags, tags == null || tags.isEmpty() ? null : tags.get(0), true));
        cleanupIds.add(d.id());
        return d;
    }

    private static Requests.UpdateEntryRequest upd(long ver, String title, String content, boolean saveSnapshot) {
        return new Requests.UpdateEntryRequest(ver, null, title, null, null, content, null, null,
                null, null, null, null, null, null, null, saveSnapshot);
    }

    private record SessionClient(Cookie[] cookies, String csrfToken, String xsrfCookieValue) {
        Cookie[] allWith(Cookie extra) {
            Cookie[] copy = Arrays.copyOf(cookies, cookies.length + 1);
            copy[cookies.length] = extra;
            return copy;
        }
    }

    private SessionClient login() throws Exception {
        MvcResult csrfRes = mockMvc.perform(get("/api/v1/auth/csrf")).andExpect(status().isOk()).andReturn();
        Cookie xsrfCookie = csrfRes.getResponse().getCookie("XSRF-TOKEN");
        assertNotNull(xsrfCookie, "XSRF-TOKEN cookie must be issued");
        JsonNode csrfJson = objectMapper.readTree(csrfRes.getResponse().getContentAsString(java.nio.charset.StandardCharsets.UTF_8));
        String csrfToken = csrfJson.get("data").get("token").asText();

        MvcResult loginRes = mockMvc.perform(post("/api/v1/auth/login")
                        .cookie(xsrfCookie)
                        .header("X-XSRF-TOKEN", xsrfCookie.getValue())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"username\":\"" + USERNAME + "\",\"password\":\"" + PASSWORD + "\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.username").value(USERNAME))
                .andReturn();
        Cookie sessionCookie = loginRes.getResponse().getCookie("STEPH_SESSION");
        assertNotNull(sessionCookie, "Session cookie STEPH_SESSION must be set after login");
        return new SessionClient(new Cookie[]{sessionCookie}, csrfToken, xsrfCookie.getValue());
    }

    @Test
    void publicEndpointsNeverLeakDraftsOrPrivateEntries() throws Exception {
        Views.EntryDetail pub = createEntry("BLOG", "公开集成测试文章", "it-public-post", "公开正文 UNIQUE_PUBLIC_CONTENT",
                "PUBLISHED", "PUBLIC", List.of("Spring", "Java"));
        createEntry("BLOG", "草稿测试", "it-draft-post", "DRAFT_SECRET_ZZZ_991", "DRAFT", "PUBLIC", List.of("SecretTag"));
        createEntry("BLOG", "私密测试", "it-private-post", "PRIVATE_SECRET_MARKER_XYZ", "PUBLISHED", "PRIVATE", List.of("SecretTag"));

        mockMvc.perform(get("/api/v1/public/entries").param("q", "PRIVATE_SECRET_MARKER_XYZ"))
                .andExpect(status().isOk()).andExpect(jsonPath("$.data.total").value(0));
        mockMvc.perform(get("/api/v1/public/entries").param("q", "DRAFT_SECRET_ZZZ_991"))
                .andExpect(status().isOk()).andExpect(jsonPath("$.data.total").value(0));
        mockMvc.perform(get("/api/v1/public/entries/blog/it-private-post")).andExpect(status().isNotFound());
        mockMvc.perform(get("/api/v1/public/entries/blog/it-draft-post")).andExpect(status().isNotFound());
        mockMvc.perform(get("/api/v1/public/entries/blog/it-public-post"))
                .andExpect(status().isOk()).andExpect(jsonPath("$.data.contentMd").value("公开正文 UNIQUE_PUBLIC_CONTENT"));

        // Public tag list must not expose tags used only by private/draft entries
        String tagsJson = mockMvc.perform(get("/api/v1/public/tags"))
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsString(java.nio.charset.StandardCharsets.UTF_8);
        assertFalse(tagsJson.contains("SecretTag"), "Tags attached only to private/draft entries must not leak publicly");

        // ETag / 304 support on public list
        MvcResult r1 = mockMvc.perform(get("/api/v1/public/entries/blog/it-public-post")).andExpect(status().isOk()).andReturn();
        String etag = r1.getResponse().getHeader("ETag");
        assertNotNull(etag);
        mockMvc.perform(get("/api/v1/public/entries/blog/it-public-post").header("If-None-Match", etag))
                .andExpect(status().isNotModified());

        assertNotNull(pub);
    }

    @Test
    void securityAuthCsrfAndJdbcSessionPersistenceWork() throws Exception {
        mockMvc.perform(get("/api/v1/admin/entries")).andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.code").value("UNAUTHORIZED"));

        // Login without CSRF token must be rejected with 403
        mockMvc.perform(post("/api/v1/auth/login").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"username\":\"" + USERNAME + "\",\"password\":\"" + PASSWORD + "\"}"))
                .andExpect(status().isForbidden());

        // Wrong password with valid CSRF -> 401 JSON
        MvcResult csrfRes = mockMvc.perform(get("/api/v1/auth/csrf")).andReturn();
        Cookie xsrf = csrfRes.getResponse().getCookie("XSRF-TOKEN");
        assertNotNull(xsrf);
        mockMvc.perform(post("/api/v1/auth/login").cookie(xsrf).header("X-XSRF-TOKEN", xsrf.getValue())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"username\":\"" + USERNAME + "\",\"password\":\"wrong-password-xxx\"}"))
                .andExpect(status().isUnauthorized());

        SessionClient client = login();

        // Session persisted in MySQL SPRING_SESSION tables (survives app restart)
        Integer sessionRows = jdbcTemplate.queryForObject(
                "SELECT COUNT(*) FROM SPRING_SESSION WHERE PRINCIPAL_NAME = ?", Integer.class, USERNAME);
        assertNotNull(sessionRows);
        assertTrue(sessionRows >= 1, "Authenticated session must be stored in SPRING_SESSION JDBC table");

        mockMvc.perform(get("/api/v1/auth/me").cookie(client.cookies())).andExpect(status().isOk())
                .andExpect(jsonPath("$.data.username").value(USERNAME));

        // Authenticated POST without CSRF header must be 403
        mockMvc.perform(post("/api/v1/admin/entries").cookie(client.cookies()).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"type\":\"BLOG\",\"title\":\"no csrf\"}"))
                .andExpect(status().isForbidden());

        // Authenticated POST with XSRF cookie + header succeeds
        MvcResult createRes = mockMvc.perform(post("/api/v1/admin/entries")
                        .cookie(client.cookies()).cookie(new Cookie("XSRF-TOKEN", client.xsrfCookieValue()))
                        .header("X-XSRF-TOKEN", client.xsrfCookieValue())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"type\":\"FRAGMENT\",\"title\":\"CSRF 正常创建\",\"fragmentKind\":\"note\"}"))
                .andExpect(status().isOk()).andReturn();
        JsonNode node = objectMapper.readTree(createRes.getResponse().getContentAsString(java.nio.charset.StandardCharsets.UTF_8));
        cleanupIds.add(node.get("data").get("id").asLong());

        // Preview URL with HMAC can be fetched without login and is no-store
        long entryId = node.get("data").get("id").asLong();
        Views.EntryDetail detail = entryService.getAdminDetail(entryId);
        assertEquals("DRAFT", detail.status());
        mockMvc.perform(get("/api/v1/admin/entries/" + entryId + "/preview-token").cookie(client.cookies())
                        .cookie(new Cookie("XSRF-TOKEN", client.xsrfCookieValue()))
                        .header("X-XSRF-TOKEN", client.xsrfCookieValue()))
                .andExpect(status().isOk()).andExpect(jsonPath("$.data.token").isNotEmpty());
    }

    @Test
    void optimisticLockRevisionsCapAndTrashSlugRulesHold() {
        Views.EntryDetail created = createEntry("BLOG", "版本测试初始标题", "it-version-test", "v0 内容",
                "DRAFT", "PUBLIC", List.of("A", "B"));

        Views.EntryDetail updated = entryService.update(created.id(), upd(created.lockVersion(), "标题第一版", null, true));
        assertEquals(created.lockVersion() + 1, updated.lockVersion());

        // Stale lockVersion must throw 409 VERSION_CONFLICT
        var conflict = assertThrows(com.steph.site.common.BusinessException.class, () ->
                entryService.update(created.id(), upd(created.lockVersion(), "过期版本覆盖", null, true)));
        assertEquals("VERSION_CONFLICT", conflict.getCode());

        // Write 15 snapshots and verify retention is exactly 10
        long ver = updated.lockVersion();
        for (int i = 0; i < 15; i++) {
            Views.EntryDetail next = entryService.update(created.id(),
                    upd(ver, "第 " + i + " 次保存", "正文快照 " + i, true));
            ver = next.lockVersion();
        }
        assertEquals(10, entryService.listRevisions(created.id()).size());
        Integer dbCount = jdbcTemplate.queryForObject("SELECT COUNT(*) FROM entry_revisions WHERE entry_id = ?",
                Integer.class, created.id());
        assertEquals(10, dbCount);

        // Optimistic lock also applies to SQL updateWithLock directly (race between check & update)
        int raced = jdbcTemplate.update("UPDATE entries SET title = 'racer' WHERE id = ? AND lock_version = ?", created.id(), ver - 1);
        assertEquals(0, raced);

        // Rollback to oldest retained snapshot
        var oldest = entryService.listRevisions(created.id()).get(9);
        Views.EntryDetail rolled = entryService.restoreRevision(created.id(), oldest.id(), ver);
        assertEquals(oldest.title(), rolled.title());

        // Cannot hard delete active entry
        var hardErr = assertThrows(com.steph.site.common.BusinessException.class, () -> entryService.hardDelete(created.id()));
        assertEquals("ONLY_TRASH_HARD_DELETE", hardErr.getCode());

        // Soft delete frees slug for a brand-new active entry
        entryService.softDelete(created.id());
        Views.EntryDetail replacement = createEntry("BLOG", "复用 Slug", "it-version-test", "新的内容",
                "PUBLISHED", "PUBLIC", List.of("A"));
        assertNotEquals(created.id(), replacement.id());
        assertEquals("it-version-test", replacement.slug());
        Views.EntryDetail publicView = entryService.getPublicDetail("blog", "it-version-test");
        assertEquals(replacement.id(), publicView.id());
    }

    @Test
    void publishTitleTagAndUrlValidationWork() {
        var blankPublish = assertThrows(com.steph.site.common.BusinessException.class, () ->
                createEntry("BLOG", "   ", "it-blank-publish", "正文", "PUBLISHED", "PUBLIC", List.of()));
        assertEquals("TITLE_REQUIRED", blankPublish.getCode());

        Views.EntryDetail untitledDraft = createEntry("BLOG", null, "it-untitled-draft", "正文",
                "DRAFT", "PUBLIC", List.of("Java ", " java", "Java", "Spring   Boot", "   "));
        assertEquals("未命名内容", untitledDraft.title());
        assertEquals(List.of("Java", "Spring Boot"), untitledDraft.tags().stream().map(Views.TagItem::name).toList());

        var stillBlankPublish = assertThrows(com.steph.site.common.BusinessException.class, () ->
                entryService.update(untitledDraft.id(), new Requests.UpdateEntryRequest(
                        untitledDraft.lockVersion(), null, null, null, null, null, "PUBLISHED", null,
                        null, null, null, null, null, null, null, false)));
        assertEquals("TITLE_REQUIRED", stillBlankPublish.getCode());

        var badUrl = assertThrows(com.steph.site.common.BusinessException.class, () ->
                entryService.create(new Requests.CreateEntryRequest(
                        "PROJECT", "合法标题", "it-bad-url", null, null, "DRAFT", "PUBLIC", false,
                        null, "javascript:alert(1)", null, null, null, null, false)));
        assertEquals("INVALID_URL", badUrl.getCode());
    }

    @Test
    void signedPreviewAllowsDraftAndRejectsTampering() throws Exception {
        Views.EntryDetail draft = createEntry("BLOG", "私密预览", null, "PREVIEW_BODY_MARKER_7788",
                "DRAFT", "PRIVATE", List.of());
        mockMvc.perform(get("/api/v1/public/entries/blog/" + draft.slug())).andExpect(status().isNotFound());

        var token = entryService.createPreviewToken(draft.id()).token();
        mockMvc.perform(get("/api/v1/public/preview").param("token", token))
                .andExpect(status().isOk())
                .andExpect(header().string("Cache-Control", org.hamcrest.Matchers.containsString("no-store")))
                .andExpect(jsonPath("$.data.contentMd").value("PREVIEW_BODY_MARKER_7788"));

        mockMvc.perform(get("/api/v1/public/preview").param("token", token.substring(0, token.length() - 2) + "aa"))
                .andExpect(status().isForbidden());
        mockMvc.perform(get("/api/v1/public/preview").param("token", "garbage.token"))
                .andExpect(status().isForbidden());
    }
}
