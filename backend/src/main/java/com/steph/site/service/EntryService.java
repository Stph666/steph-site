package com.steph.site.service;

import com.baomidou.mybatisplus.core.metadata.IPage;
import com.baomidou.mybatisplus.core.toolkit.Wrappers;
import com.baomidou.mybatisplus.extension.plugins.pagination.Page;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.steph.site.common.BusinessException;
import com.steph.site.common.PageResult;
import com.steph.site.common.SlugUtils;
import com.steph.site.config.CacheConfig;
import com.steph.site.dto.Requests;
import com.steph.site.dto.TagView;
import com.steph.site.dto.Views;
import com.steph.site.entity.EntryEntity;
import com.steph.site.entity.EntryRevisionEntity;
import com.steph.site.entity.EntryTagEntity;
import com.steph.site.entity.TagEntity;
import com.steph.site.mapper.EntryMapper;
import com.steph.site.mapper.EntryRevisionMapper;
import com.steph.site.mapper.EntryTagMapper;
import com.steph.site.mapper.TagMapper;
import org.springframework.cache.annotation.Cacheable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.stream.Collectors;

@Service
public class EntryService {

    public static final LocalDateTime SENTINEL = EntryEntity.NOT_DELETED;
    private static final Set<String> VALID_TYPES = Set.of(
            EntryEntity.TYPE_BLOG, EntryEntity.TYPE_PROJECT, EntryEntity.TYPE_FRAGMENT, EntryEntity.TYPE_PAGE);

    private final EntryMapper entryMapper;
    private final TagMapper tagMapper;
    private final EntryTagMapper entryTagMapper;
    private final EntryRevisionMapper revisionMapper;
    private final PreviewTokenService previewTokenService;
    private final PublicCacheInvalidator cacheInvalidator;
    private final ObjectMapper objectMapper;

    public EntryService(EntryMapper entryMapper,
                        TagMapper tagMapper,
                        EntryTagMapper entryTagMapper,
                        EntryRevisionMapper revisionMapper,
                        PreviewTokenService previewTokenService,
                        PublicCacheInvalidator cacheInvalidator,
                        ObjectMapper objectMapper) {
        this.entryMapper = entryMapper;
        this.tagMapper = tagMapper;
        this.entryTagMapper = entryTagMapper;
        this.revisionMapper = revisionMapper;
        this.previewTokenService = previewTokenService;
        this.cacheInvalidator = cacheInvalidator;
        this.objectMapper = objectMapper;
    }

    // ---------- Public API (always PUBLIC + PUBLISHED + non-deleted) ----------

    @Cacheable(value = CacheConfig.CACHE_HOME, key = "'home'")
    public Map<String, Object> getHome() {
        List<EntryEntity> featured = new ArrayList<>(entryMapper.listFeaturedProjects(4, SENTINEL));
        if (featured.size() < 4) {
            Set<Long> existingIds = featured.stream().map(EntryEntity::getId).collect(Collectors.toSet());
            for (EntryEntity p : entryMapper.listLatestPublic(EntryEntity.TYPE_PROJECT, 4 - featured.size(), SENTINEL)) {
                if (existingIds.add(p.getId())) {
                    featured.add(p);
                }
            }
        }
        List<EntryEntity> latestPosts = entryMapper.listLatestPublic(EntryEntity.TYPE_BLOG, 6, SENTINEL);
        Map<String, Object> result = new LinkedHashMap<>();
        result.put("featuredProjects", toSummaryList(featured));
        result.put("latestPosts", toSummaryList(latestPosts));
        return result;
    }

    @Cacheable(value = CacheConfig.CACHE_PUBLIC_LIST,
            key = "(#type == null ? '' : #type) + '|' + (#tag == null ? '' : #tag) + '|' + (#q == null ? '' : #q) + '|' + #featuredOnly + '|' + (#kind == null ? '' : #kind) + '|' + #page + '|' + #size")
    public PageResult<Views.EntrySummary> pagePublic(String type, String tag, String q, Boolean featuredOnly,
                                                     String kind, long page, long size) {
        String normalizedType = (type == null || type.isBlank() || type.equalsIgnoreCase("all"))
                ? null : normalizeType(type);
        String normalizedKind = (kind != null && (kind.equals("essay") || kind.equals("note"))) ? kind : null;
        long safePage = Math.max(1, page);
        long safeSize = size <= 0 ? 12 : Math.min(size, 100);
        IPage<EntryEntity> mpPage = new Page<>(safePage, safeSize);
        IPage<EntryEntity> result = entryMapper.pagePublic(mpPage, normalizedType,
                cleanOptional(tag, 64), cleanSearch(q), Boolean.TRUE.equals(featuredOnly), normalizedKind, SENTINEL);
        List<Views.EntrySummary> summaries = toSummaryList(result.getRecords());
        return new PageResult<>(summaries, result.getTotal(), result.getCurrent(), result.getSize());
    }

    @Cacheable(value = CacheConfig.CACHE_PUBLIC_DETAIL, key = "#typeSegment + ':' + #slug")
    public Views.EntryDetail getPublicDetail(String typeSegment, String slug) {
        String type = normalizeTypeSegment(typeSegment);
        EntryEntity entity = entryMapper.selectPublicBySlug(type, slug, SENTINEL);
        if (entity == null) {
            throw BusinessException.notFound("内容不存在或未公开");
        }
        return toDetail(entity);
    }

    @Cacheable(value = CacheConfig.CACHE_TAGS, key = "'public'")
    public List<TagView> listPublicTags() {
        return tagMapper.selectPublicTags(SENTINEL);
    }

    public Views.EntryDetail previewByToken(String token) {
        long entryId = previewTokenService.verifyAndGetEntryId(token);
        EntryEntity entity = entryMapper.selectActiveById(entryId, SENTINEL);
        if (entity == null) {
            throw BusinessException.notFound("预览的内容已被删除");
        }
        return toDetail(entity);
    }

    // ---------- Admin API ----------

    public PageResult<Views.EntrySummary> pageAdmin(String type, String status, String visibility,
                                                    String q, String tag, long page, long size) {
        String normalizedType = (type == null || type.isBlank() || type.equalsIgnoreCase("all"))
                ? null : normalizeType(type);
        String normStatus = (status == null || status.isBlank()) ? "ALL" : status.trim().toUpperCase(Locale.ROOT);
        if (!Set.of("ALL", EntryEntity.STATUS_DRAFT, EntryEntity.STATUS_PUBLISHED).contains(normStatus)) {
            throw BusinessException.badRequest("INVALID_STATUS", "状态筛选只能是 ALL / DRAFT / PUBLISHED");
        }
        String normVisibility = (visibility == null || visibility.isBlank()) ? "ALL" : visibility.trim().toUpperCase(Locale.ROOT);
        if (!Set.of("ALL", EntryEntity.VISIBILITY_PUBLIC, EntryEntity.VISIBILITY_PRIVATE).contains(normVisibility)) {
            throw BusinessException.badRequest("INVALID_VISIBILITY", "可见性筛选只能是 ALL / PUBLIC / PRIVATE");
        }
        long safePage = Math.max(1, page);
        long safeSize = size <= 0 ? 20 : Math.min(size, 100);
        IPage<EntryEntity> result = entryMapper.pageAdmin(new Page<>(safePage, safeSize), normalizedType,
                normStatus, normVisibility, cleanSearch(q), cleanOptional(tag, 64), SENTINEL);
        return new PageResult<>(toSummaryList(result.getRecords()), result.getTotal(), result.getCurrent(), result.getSize());
    }

    public Views.EntryDetail getAdminDetail(long id) {
        EntryEntity entity = entryMapper.selectActiveById(id, SENTINEL);
        if (entity == null) {
            throw BusinessException.notFound("内容不存在或已在回收站中");
        }
        return toDetail(entity);
    }

    public Views.AdminCounts adminCounts() {
        long blog = countActiveByType(EntryEntity.TYPE_BLOG);
        long project = countActiveByType(EntryEntity.TYPE_PROJECT);
        long fragment = countActiveByType(EntryEntity.TYPE_FRAGMENT);
        long page = countActiveByType(EntryEntity.TYPE_PAGE);
        long draft = entryMapper.selectCount(Wrappers.<EntryEntity>lambdaQuery()
                .eq(EntryEntity::getDeletedAt, SENTINEL).eq(EntryEntity::getStatus, EntryEntity.STATUS_DRAFT));
        long privateCount = entryMapper.selectCount(Wrappers.<EntryEntity>lambdaQuery()
                .eq(EntryEntity::getDeletedAt, SENTINEL).eq(EntryEntity::getVisibility, EntryEntity.VISIBILITY_PRIVATE));
        long trash = entryMapper.selectCount(Wrappers.<EntryEntity>lambdaQuery()
                .ne(EntryEntity::getDeletedAt, SENTINEL));
        return new Views.AdminCounts(blog + project + fragment + page, blog, project, fragment, page, draft, privateCount, trash);
    }

    private long countActiveByType(String type) {
        return entryMapper.selectCount(Wrappers.<EntryEntity>lambdaQuery()
                .eq(EntryEntity::getDeletedAt, SENTINEL).eq(EntryEntity::getType, type));
    }

    @Transactional
    public Views.EntryDetail create(Requests.CreateEntryRequest req) {
        String type = normalizeType(req.type());
        String status = normalizeStatus(req.status() == null || req.status().isBlank() ? EntryEntity.STATUS_DRAFT : req.status());
        String visibility = normalizeVisibility(req.visibility() == null || req.visibility().isBlank() ? EntryEntity.VISIBILITY_PUBLIC : req.visibility());
        String title = cleanTitle(req.title());
        if (EntryEntity.STATUS_PUBLISHED.equals(status)) {
            requireValidPublishTitle(title);
        }
        String baseSlug = SlugUtils.toSlug(req.slug() != null && !req.slug().isBlank() ? req.slug() : title);
        String slug = ensureUniqueSlug(type, baseSlug, null);

        EntryEntity e = new EntryEntity();
        e.setType(type);
        e.setSlug(slug);
        e.setTitle(title);
        String summary = req.summary() == null ? "" : req.summary().trim();
        e.setSummary(summary.isEmpty() ? deriveSummary(req.contentMd()) : summary);
        e.setContentMd(req.contentMd() == null ? "" : req.contentMd());
        e.setStatus(status);
        e.setVisibility(visibility);
        e.setFeatured(Boolean.TRUE.equals(req.featured()));
        e.setCoverUrl(SlugUtils.normalizeImageUrlOrThrow(req.coverUrl(), "封面地址"));
        e.setProjectUrl(SlugUtils.normalizeUrlOrThrow(req.projectUrl(), "项目地址"));
        e.setRepoUrl(SlugUtils.normalizeUrlOrThrow(req.repoUrl(), "仓库地址"));
        e.setFragmentKind(normalizeFragmentKind(type, req.fragmentKind()));
        e.setLockVersion(0L);
        e.setPublishedAt(EntryEntity.STATUS_PUBLISHED.equals(status) ? LocalDateTime.now() : null);
        entryMapper.insert(e);

        syncTags(e.getId(), req.tags() == null ? List.of() : req.tags(), req.primaryTag());
        recordRevisionFromDb(e.getId());
        cacheInvalidator.evictAfterCommit();
        return getAdminDetail(e.getId());
    }

    @Transactional
    public Views.EntryDetail update(long id, Requests.UpdateEntryRequest req) {
        EntryEntity current = entryMapper.selectActiveById(id, SENTINEL);
        if (current == null) {
            throw BusinessException.notFound("内容不存在或已在回收站中");
        }
        if (!req.lockVersion().equals(current.getLockVersion())) {
            throw BusinessException.conflict("VERSION_CONFLICT", "内容已被修改（当前版本 v" + current.getLockVersion()
                    + "，你的版本 v" + req.lockVersion() + "），请先处理冲突后再保存");
        }

        String nextStatus = req.status() == null ? current.getStatus() : normalizeStatus(req.status());
        String nextVisibility = req.visibility() == null ? current.getVisibility() : normalizeVisibility(req.visibility());
        String nextTitle = req.title() == null ? current.getTitle() : cleanTitle(req.title());
        if (EntryEntity.STATUS_PUBLISHED.equals(nextStatus)
                && (req.title() != null || !EntryEntity.STATUS_PUBLISHED.equals(current.getStatus()))) {
            requireValidPublishTitle(nextTitle);
        }
        String nextSlug = current.getSlug();
        if (req.slug() != null && !req.slug().isBlank()) {
            String desired = SlugUtils.toSlug(req.slug());
            if (!desired.equals(current.getSlug())) {
                EntryEntity taken = entryMapper.selectActiveBySlug(current.getType(), desired, SENTINEL);
                if (taken != null) {
                    throw BusinessException.conflict("SLUG_CONFLICT", "Slug「" + desired + "」已被同类型内容占用，请换一个");
                }
            }
            nextSlug = desired;
        }

        EntryEntity next = new EntryEntity();
        next.setId(current.getId());
        next.setType(current.getType());
        next.setSlug(nextSlug);
        next.setTitle(nextTitle);
        next.setSummary(req.summary() == null ? current.getSummary() : req.summary().trim());
        next.setContentMd(req.contentMd() == null ? current.getContentMd() : req.contentMd());
        next.setStatus(nextStatus);
        next.setVisibility(nextVisibility);
        next.setFeatured(req.featured() == null ? Boolean.TRUE.equals(current.getFeatured()) : req.featured());
        next.setCoverUrl(req.coverUrl() == null ? current.getCoverUrl() : SlugUtils.normalizeImageUrlOrThrow(req.coverUrl(), "封面地址"));
        next.setProjectUrl(req.projectUrl() == null ? current.getProjectUrl() : SlugUtils.normalizeUrlOrThrow(req.projectUrl(), "项目地址"));
        next.setRepoUrl(req.repoUrl() == null ? current.getRepoUrl() : SlugUtils.normalizeUrlOrThrow(req.repoUrl(), "仓库地址"));
        next.setFragmentKind(req.fragmentKind() == null
                ? normalizeFragmentKind(current.getType(), current.getFragmentKind())
                : normalizeFragmentKind(current.getType(), req.fragmentKind()));
        next.setPublishedAt(current.getPublishedAt());
        if (EntryEntity.STATUS_PUBLISHED.equals(nextStatus) && next.getPublishedAt() == null) {
            next.setPublishedAt(LocalDateTime.now());
        }
        next.setLockVersion(req.lockVersion());

        int rows = entryMapper.updateWithLock(next, SENTINEL);
        if (rows == 0) {
            EntryEntity latest = entryMapper.selectActiveById(id, SENTINEL);
            if (latest == null) {
                throw BusinessException.notFound("内容已被删除，无法保存");
            }
            throw BusinessException.conflict("VERSION_CONFLICT", "保存时检测到版本冲突（最新版本 v" + latest.getLockVersion() + "），请查看差异后处理");
        }

        if (req.tags() != null || req.primaryTag() != null) {
            List<String> effectiveTags = req.tags() != null ? req.tags()
                    : tagMapper.selectTagsByEntryIds(List.of(id)).stream().map(TagView::getName).toList();
            syncTags(id, effectiveTags, req.primaryTag());
        }

        boolean becamePublished = !EntryEntity.STATUS_PUBLISHED.equals(current.getStatus())
                && EntryEntity.STATUS_PUBLISHED.equals(nextStatus);
        if (Boolean.TRUE.equals(req.saveSnapshot()) || becamePublished || shouldSnapshotByTime(id)) {
            recordRevisionFromDb(id);
        }
        cacheInvalidator.evictAfterCommit();
        return getAdminDetail(id);
    }

    @Transactional
    public void softDelete(long id) {
        EntryEntity current = entryMapper.selectActiveById(id, SENTINEL);
        if (current == null) {
            throw BusinessException.notFound("内容不存在或已在回收站中");
        }
        entryMapper.softDelete(id, SENTINEL);
        cacheInvalidator.evictAfterCommit();
    }

    public PageResult<Views.EntrySummary> pageTrash(long page, long size) {
        long safePage = Math.max(1, page);
        long safeSize = size <= 0 ? 20 : Math.min(size, 100);
        IPage<EntryEntity> result = entryMapper.pageTrash(new Page<>(safePage, safeSize), SENTINEL);
        return new PageResult<>(toSummaryList(result.getRecords()), result.getTotal(), result.getCurrent(), result.getSize());
    }

    @Transactional
    public Views.EntryDetail restoreFromTrash(long id) {
        EntryEntity existing = entryMapper.selectById(id);
        if (existing == null) {
            throw BusinessException.notFound("回收站中不存在该内容");
        }
        if (SENTINEL.equals(existing.getDeletedAt())) {
            throw BusinessException.badRequest("NOT_IN_TRASH", "该内容不在回收站中");
        }
        String targetSlug = ensureUniqueSlug(existing.getType(), existing.getSlug(), id);
        entryMapper.restoreFromTrash(id, targetSlug, SENTINEL);
        cacheInvalidator.evictAfterCommit();
        return getAdminDetail(id);
    }

    @Transactional
    public void hardDelete(long id) {
        EntryEntity existing = entryMapper.selectById(id);
        if (existing == null || SENTINEL.equals(existing.getDeletedAt())) {
            throw BusinessException.badRequest("ONLY_TRASH_HARD_DELETE", "只能彻底删除回收站中的内容，请先移入回收站");
        }
        entryMapper.hardDeleteTrashed(id, SENTINEL);
        cacheInvalidator.evictAfterCommit();
    }

    // ---------- Revisions & tags management ----------

    public List<Views.RevisionSummary> listRevisions(long entryId) {
        if (entryMapper.selectById(entryId) == null) {
            throw BusinessException.notFound("内容不存在");
        }
        return revisionMapper.selectRecentSummaries(entryId).stream()
                .map(r -> new Views.RevisionSummary(r.getId(), r.getEntryId(), r.getTitle(),
                        r.getSummary(), r.getStatus(), r.getVisibility(), r.getCreatedAt()))
                .toList();
    }

    public Views.RevisionDetail getRevision(long entryId, long revisionId) {
        EntryRevisionEntity r = revisionMapper.selectOwned(revisionId, entryId);
        if (r == null) {
            throw BusinessException.notFound("历史版本不存在");
        }
        SnapshotTags tags = parseSnapshotTags(r.getTagsSnapshot());
        return new Views.RevisionDetail(r.getId(), r.getEntryId(), r.getTitle(), r.getSummary(),
                r.getContentMd() == null ? "" : r.getContentMd(), r.getStatus(), r.getVisibility(),
                r.getCoverUrl(), r.getProjectUrl(), r.getRepoUrl(), r.getFragmentKind(),
                tags.names(), tags.primary(), r.getCreatedAt());
    }

    @Transactional
    public Views.EntryDetail restoreRevision(long entryId, long revisionId, long lockVersion) {
        EntryEntity current = entryMapper.selectActiveById(entryId, SENTINEL);
        if (current == null) {
            throw BusinessException.notFound("内容不存在或已在回收站中");
        }
        EntryRevisionEntity rev = revisionMapper.selectOwned(revisionId, entryId);
        if (rev == null) {
            throw BusinessException.notFound("历史版本不存在");
        }
        // Snapshot current state before rolling back so rollback itself can be undone.
        recordRevisionFromDb(entryId);

        EntryEntity next = new EntryEntity();
        next.setId(entryId);
        next.setType(current.getType());
        EntryEntity slugOwner = entryMapper.selectActiveBySlug(current.getType(), current.getSlug(), SENTINEL);
        next.setSlug(slugOwner == null || slugOwner.getId().equals(entryId)
                ? current.getSlug() : ensureUniqueSlug(current.getType(), current.getSlug(), entryId));
        next.setTitle(rev.getTitle());
        next.setSummary(rev.getSummary());
        next.setContentMd(rev.getContentMd() == null ? "" : rev.getContentMd());
        next.setStatus(rev.getStatus());
        next.setVisibility(rev.getVisibility());
        next.setFeatured(Boolean.TRUE.equals(current.getFeatured()));
        next.setCoverUrl(rev.getCoverUrl());
        next.setProjectUrl(rev.getProjectUrl());
        next.setRepoUrl(rev.getRepoUrl());
        next.setFragmentKind(normalizeFragmentKind(current.getType(), rev.getFragmentKind()));
        next.setPublishedAt(current.getPublishedAt() != null ? current.getPublishedAt() : rev.getCreatedAt());
        next.setLockVersion(lockVersion);

        int rows = entryMapper.updateWithLock(next, SENTINEL);
        if (rows == 0) {
            throw BusinessException.conflict("VERSION_CONFLICT", "回滚时版本已变化，请刷新后重试");
        }
        SnapshotTags tags = parseSnapshotTags(rev.getTagsSnapshot());
        syncTags(entryId, tags.names(), tags.primary());
        cacheInvalidator.evictAfterCommit();
        return getAdminDetail(entryId);
    }

    public List<TagView> listAdminTags() {
        return tagMapper.selectAdminTags(SENTINEL);
    }

    @Transactional
    public void renameTag(long tagId, String newNameRaw) {
        String name = SlugUtils.normalizeTagName(newNameRaw);
        if (name == null) {
            throw BusinessException.badRequest("INVALID_TAG", "标签名不能为空");
        }
        TagEntity tag = tagMapper.selectById(tagId);
        if (tag == null) {
            throw BusinessException.notFound("标签不存在");
        }
        TagEntity dup = tagMapper.selectByName(name);
        if (dup != null && !dup.getId().equals(tagId)) {
            throw BusinessException.conflict("TAG_EXISTS", "标签「" + name + "」已存在");
        }
        tag.setName(name);
        tagMapper.updateById(tag);
        cacheInvalidator.evictAfterCommit();
    }

    @Transactional
    public void deleteTag(long tagId) {
        TagEntity tag = tagMapper.selectById(tagId);
        if (tag == null) {
            throw BusinessException.notFound("标签不存在");
        }
        tagMapper.deleteById(tagId); // FK ON DELETE CASCADE cleans entry_tags
        cacheInvalidator.evictAfterCommit();
    }

    // ---------- Helpers ----------

    public String createPreviewUrl(long entryId) {
        return previewTokenService.create(entryId).url();
    }

    public PreviewTokenService.CreatedToken createPreviewToken(long entryId) {
        return previewTokenService.create(entryId);
    }

    private boolean shouldSnapshotByTime(long entryId) {
        LocalDateTime latest = revisionMapper.selectLatestCreatedAt(entryId);
        return latest == null || latest.isBefore(LocalDateTime.now().minusMinutes(5));
    }

    private void recordRevisionFromDb(long entryId) {
        EntryEntity e = entryMapper.selectActiveById(entryId, SENTINEL);
        if (e == null) return;
        List<TagView> tagViews = tagMapper.selectTagsByEntryIds(List.of(entryId));
        List<String> names = tagViews.stream().map(TagView::getName).toList();
        String primary = tagViews.stream().filter(t -> Boolean.TRUE.equals(t.getPrimaryTag()))
                .map(TagView::getName).findFirst().orElse(null);
        Map<String, Object> snapshot = new LinkedHashMap<>();
        snapshot.put("tags", names);
        snapshot.put("primary", primary);
        String json;
        try {
            json = objectMapper.writeValueAsString(snapshot);
        } catch (Exception ex) {
            json = "{}";
        }
        EntryRevisionEntity rev = new EntryRevisionEntity();
        rev.setEntryId(entryId);
        rev.setTitle(e.getTitle());
        rev.setSummary(e.getSummary() == null ? "" : e.getSummary());
        rev.setContentMd(e.getContentMd());
        rev.setStatus(e.getStatus());
        rev.setVisibility(e.getVisibility());
        rev.setCoverUrl(e.getCoverUrl());
        rev.setProjectUrl(e.getProjectUrl());
        rev.setRepoUrl(e.getRepoUrl());
        rev.setFragmentKind(e.getFragmentKind());
        rev.setTagsSnapshot(json);
        rev.setCreatedAt(LocalDateTime.now());
        revisionMapper.insert(rev);
        revisionMapper.deleteBeyondKeepCount(entryId);
    }

    private record SnapshotTags(List<String> names, String primary) {
    }

    private SnapshotTags parseSnapshotTags(String json) {
        if (json == null || json.isBlank()) {
            return new SnapshotTags(List.of(), null);
        }
        try {
            JsonNode node = objectMapper.readTree(json);
            List<String> names = new ArrayList<>();
            JsonNode arr = node.get("tags");
            if (arr != null && arr.isArray()) {
                arr.forEach(n -> {
                    if (n.isTextual() && !n.asText().isBlank()) names.add(n.asText());
                });
            }
            JsonNode p = node.get("primary");
            String primary = p != null && p.isTextual() ? p.asText() : null;
            return new SnapshotTags(names, primary);
        } catch (Exception e) {
            return new SnapshotTags(List.of(), null);
        }
    }

    private void syncTags(long entryId, List<String> rawNames, String primaryRaw) {
        LinkedHashMap<String, String> dedup = new LinkedHashMap<>();
        if (rawNames != null) {
            for (String raw : rawNames) {
                String n = SlugUtils.normalizeTagName(raw);
                if (n != null) {
                    dedup.putIfAbsent(n.toLowerCase(Locale.ROOT), n);
                }
            }
        }
        List<String> names = dedup.values().stream().limit(12).toList();
        List<TagEntity> tags = new ArrayList<>();
        for (String name : names) {
            TagEntity tag = tagMapper.selectByName(name);
            if (tag == null) {
                String baseSlug = SlugUtils.tagSlug(name);
                String candidateSlug = baseSlug;
                int suffix = 2;
                while (isSlugUsedByOtherName(candidateSlug, name)) {
                    candidateSlug = baseSlug.length() + suffix < 90 ? baseSlug + "-" + suffix : baseSlug.substring(0, 80) + "-" + suffix;
                    suffix++;
                    if (suffix > 50) {
                        candidateSlug = baseSlug.substring(0, Math.min(baseSlug.length(), 80)) + "-" + Integer.toHexString(name.hashCode());
                        break;
                    }
                }
                tagMapper.insertIgnoreTag(name, candidateSlug);
                tag = tagMapper.selectByName(name);
            }
            if (tag != null) {
                tags.add(tag);
            }
        }
        entryTagMapper.deleteByEntry(entryId);
        if (!tags.isEmpty()) {
            Long primaryTagId = tags.get(0).getId();
            if (primaryRaw != null && !primaryRaw.isBlank()) {
                for (TagEntity t : tags) {
                    if (t.getName().equalsIgnoreCase(primaryRaw.trim())) {
                        primaryTagId = t.getId();
                        break;
                    }
                }
            }
            List<EntryTagEntity> rows = new ArrayList<>(tags.size());
            for (TagEntity t : tags) {
                rows.add(new EntryTagEntity(entryId, t.getId(), t.getId().equals(primaryTagId)));
            }
            entryTagMapper.batchInsert(rows);
        }
    }

    private boolean isSlugUsedByOtherName(String slug, String name) {
        List<TagEntity> list = tagMapper.selectList(Wrappers.<TagEntity>lambdaQuery().eq(TagEntity::getSlug, slug));
        return list.stream().anyMatch(t -> !t.getName().equals(name));
    }

    private String ensureUniqueSlug(String type, String baseSlug, Long excludeId) {
        String candidate = baseSlug;
        int suffix = 2;
        while (true) {
            EntryEntity existing = entryMapper.selectActiveBySlug(type, candidate, SENTINEL);
            if (existing == null || (excludeId != null && existing.getId().equals(excludeId))) {
                return candidate;
            }
            String shortBase = baseSlug.length() > 160 ? baseSlug.substring(0, 160) : baseSlug;
            candidate = shortBase + "-" + suffix;
            suffix++;
            if (suffix > 100) {
                return baseSlug.substring(0, Math.min(baseSlug.length(), 150)) + "-" + System.currentTimeMillis() % 100000;
            }
        }
    }

    private List<Views.EntrySummary> toSummaryList(List<EntryEntity> entities) {
        if (entities == null || entities.isEmpty()) {
            return List.of();
        }
        List<Long> ids = entities.stream().map(EntryEntity::getId).toList();
        Map<Long, List<TagView>> grouped = tagMapper.selectTagsByEntryIds(ids).stream()
                .collect(Collectors.groupingBy(TagView::getEntryId, LinkedHashMap::new, Collectors.toList()));
        return entities.stream().map(e -> toSummary(e, mapTags(grouped.get(e.getId())))).toList();
    }

    private Views.EntrySummary toSummary(EntryEntity e, List<Views.TagItem> tags) {
        return new Views.EntrySummary(e.getId(), e.getType(), e.getSlug(), e.getTitle(), e.getSummary(),
                e.getStatus(), e.getVisibility(), Boolean.TRUE.equals(e.getFeatured()), e.getCoverUrl(),
                e.getProjectUrl(), e.getRepoUrl(), e.getFragmentKind(), e.getLockVersion(), tags,
                e.getPublishedAt(), e.getCreatedAt(), e.getUpdatedAt());
    }

    private Views.EntryDetail toDetail(EntryEntity e) {
        List<TagView> rows = tagMapper.selectTagsByEntryIds(List.of(e.getId()));
        return new Views.EntryDetail(e.getId(), e.getType(), e.getSlug(), e.getTitle(), e.getSummary(),
                e.getContentMd() == null ? "" : e.getContentMd(), e.getStatus(), e.getVisibility(),
                Boolean.TRUE.equals(e.getFeatured()), e.getCoverUrl(), e.getProjectUrl(), e.getRepoUrl(),
                e.getFragmentKind(), e.getLockVersion(), estimateReadingMinutes(e.getContentMd()),
                mapTags(rows), e.getPublishedAt(), e.getCreatedAt(), e.getUpdatedAt());
    }

    private List<Views.TagItem> mapTags(List<TagView> rows) {
        if (rows == null) return List.of();
        return rows.stream().map(r -> new Views.TagItem(r.getId(), r.getName(), r.getSlug(),
                Boolean.TRUE.equals(r.getPrimaryTag()))).toList();
    }

    public static int estimateReadingMinutes(String md) {
        if (md == null || md.isBlank()) return 0;
        String clean = md.replaceAll("```[\\s\\S]*?```", " ")
                .replaceAll("[#>*`_\\[\\]!()~-]", " ");
        int cjk = (int) clean.codePoints().filter(c -> (c >= 0x3400 && c <= 0x9fff)).count();
        String latin = clean.replaceAll("[\\u3400-\\u9fff]", " ");
        long words = latin.trim().isEmpty() ? 0 : java.util.Arrays.stream(latin.trim().split("\\s+"))
                .filter(w -> w.matches(".*[A-Za-z0-9].*")).count();
        if (cjk == 0 && words == 0) return 0;
        return Math.max(1, (int) Math.ceil(cjk / 350.0 + words / 200.0));
    }

    private static void requireValidPublishTitle(String title) {
        if (title == null || title.isBlank() || "未命名内容".equals(title)) {
            throw BusinessException.badRequest("TITLE_REQUIRED", "发布内容需要填写有效标题");
        }
    }

    private static String cleanTitle(String title) {
        String t = title == null ? "" : title.trim().replaceAll("\\s+", " ");
        if (t.isEmpty()) return "未命名内容";
        return t.length() > 255 ? t.substring(0, 255) : t;
    }

    private static String deriveSummary(String md) {
        if (md == null || md.isBlank()) return "";
        String clean = md.replaceAll("```[\\s\\S]*?```", " ")
                .replaceAll("!\\[[^\\]]*\\]\\([^)]*\\)", " ")
                .replaceAll("\\[([^\\]]+)\\]\\([^)]*\\)", "$1")
                .replaceAll("[#>*`_~]", "")
                .replaceAll("\\s+", " ").trim();
        return clean.length() > 140 ? clean.substring(0, 140) + "…" : clean;
    }

    private static String cleanSearch(String q) {
        if (q == null) return null;
        String s = q.trim();
        if (s.isEmpty()) return null;
        if (s.length() > 100) s = s.substring(0, 100);
        return s.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_");
    }

    private static String cleanOptional(String s, int max) {
        if (s == null || s.isBlank()) return null;
        String v = s.trim();
        return v.length() > max ? v.substring(0, max) : v;
    }

    public static String normalizeType(String type) {
        String t = type == null ? "" : type.trim().toUpperCase(Locale.ROOT);
        if (Set.of("BLOG", "PROJECT", "FRAGMENT", "PAGE").contains(t)) return t;
        throw BusinessException.badRequest("INVALID_TYPE", "type 只能是 BLOG / PROJECT / FRAGMENT / PAGE");
    }

    public static String normalizeTypeSegment(String segment) {
        return switch (segment == null ? "" : segment.toLowerCase(Locale.ROOT)) {
            case "blog" -> EntryEntity.TYPE_BLOG;
            case "project" -> EntryEntity.TYPE_PROJECT;
            case "fragment" -> EntryEntity.TYPE_FRAGMENT;
            case "page" -> EntryEntity.TYPE_PAGE;
            default -> throw BusinessException.notFound("内容类型不存在");
        };
    }

    private static String normalizeStatus(String status) {
        String s = status.trim().toUpperCase(Locale.ROOT);
        if (s.equals(EntryEntity.STATUS_DRAFT) || s.equals(EntryEntity.STATUS_PUBLISHED)) return s;
        throw BusinessException.badRequest("INVALID_STATUS", "状态只能是 DRAFT 或 PUBLISHED");
    }

    private static String normalizeVisibility(String visibility) {
        String v = visibility.trim().toUpperCase(Locale.ROOT);
        if (v.equals(EntryEntity.VISIBILITY_PUBLIC) || v.equals(EntryEntity.VISIBILITY_PRIVATE)) return v;
        throw BusinessException.badRequest("INVALID_VISIBILITY", "可见性只能是 PUBLIC 或 PRIVATE");
    }

    private static String normalizeFragmentKind(String type, String kind) {
        if (!EntryEntity.TYPE_FRAGMENT.equals(type)) return null;
        if ("essay".equalsIgnoreCase(kind)) return "essay";
        return "note";
    }
}
