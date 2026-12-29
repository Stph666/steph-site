package com.steph.site.controller;

import com.steph.site.common.ApiResponse;
import com.steph.site.common.PageResult;
import com.steph.site.dto.Requests;
import com.steph.site.dto.TagView;
import com.steph.site.dto.Views;
import com.steph.site.service.EntryService;
import com.steph.site.service.PreviewTokenService;
import com.steph.site.service.SiteSettingService;
import jakarta.validation.Valid;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/v1/admin")
public class AdminContentController {

    private final EntryService entryService;
    private final SiteSettingService siteSettingService;

    public AdminContentController(EntryService entryService, SiteSettingService siteSettingService) {
        this.entryService = entryService;
        this.siteSettingService = siteSettingService;
    }

    @GetMapping("/entries")
    public ApiResponse<PageResult<Views.EntrySummary>> list(
            @RequestParam(required = false) String type,
            @RequestParam(required = false) String status,
            @RequestParam(required = false) String visibility,
            @RequestParam(required = false) String q,
            @RequestParam(required = false) String tag,
            @RequestParam(defaultValue = "1") long page,
            @RequestParam(defaultValue = "20") long size) {
        return ApiResponse.ok(entryService.pageAdmin(type, status, visibility, q, tag, page, size));
    }

    @GetMapping("/entries/{id}")
    public ApiResponse<Views.EntryDetail> detail(@PathVariable long id) {
        return ApiResponse.ok(entryService.getAdminDetail(id));
    }

    @PostMapping("/entries")
    public ApiResponse<Views.EntryDetail> create(@Valid @RequestBody Requests.CreateEntryRequest req) {
        return ApiResponse.ok(entryService.create(req));
    }

    @PutMapping("/entries/{id}")
    public ApiResponse<Views.EntryDetail> update(@PathVariable long id,
                                                 @Valid @RequestBody Requests.UpdateEntryRequest req) {
        return ApiResponse.ok(entryService.update(id, req));
    }

    @DeleteMapping("/entries/{id}")
    public ApiResponse<Map<String, Boolean>> delete(@PathVariable long id) {
        entryService.softDelete(id);
        return ApiResponse.ok(Map.of("deleted", true));
    }

    @GetMapping("/entries/{id}/preview-token")
    public ApiResponse<Views.PreviewTokenResponse> previewToken(@PathVariable long id) {
        PreviewTokenService.CreatedToken token = entryService.createPreviewToken(id);
        return ApiResponse.ok(new Views.PreviewTokenResponse(token.token(), token.url(), token.expiresAt()));
    }

    @GetMapping("/entries/{id}/revisions")
    public ApiResponse<List<Views.RevisionSummary>> revisions(@PathVariable long id) {
        return ApiResponse.ok(entryService.listRevisions(id));
    }

    @GetMapping("/entries/{id}/revisions/{revId}")
    public ApiResponse<Views.RevisionDetail> revisionDetail(@PathVariable long id, @PathVariable long revId) {
        return ApiResponse.ok(entryService.getRevision(id, revId));
    }

    @PostMapping("/entries/{id}/revisions/{revId}/restore")
    public ApiResponse<Views.EntryDetail> restoreRevision(@PathVariable long id,
                                                         @PathVariable long revId,
                                                         @Valid @RequestBody Requests.RestoreRevisionRequest req) {
        return ApiResponse.ok(entryService.restoreRevision(id, revId, req.lockVersion()));
    }

    @GetMapping("/trash")
    public ApiResponse<PageResult<Views.EntrySummary>> trash(@RequestParam(defaultValue = "1") long page,
                                                             @RequestParam(defaultValue = "20") long size) {
        return ApiResponse.ok(entryService.pageTrash(page, size));
    }

    @PostMapping("/trash/{id}/restore")
    public ApiResponse<Views.EntryDetail> restoreTrash(@PathVariable long id) {
        return ApiResponse.ok(entryService.restoreFromTrash(id));
    }

    @DeleteMapping("/trash/{id}")
    public ApiResponse<Map<String, Boolean>> hardDeleteTrash(@PathVariable long id) {
        entryService.hardDelete(id);
        return ApiResponse.ok(Map.of("deleted", true));
    }

    @GetMapping("/stats")
    public ApiResponse<Views.AdminCounts> stats() {
        return ApiResponse.ok(entryService.adminCounts());
    }

    @GetMapping("/tags")
    public ApiResponse<List<TagView>> tags() {
        return ApiResponse.ok(entryService.listAdminTags());
    }

    @PutMapping("/tags/{id}")
    public ApiResponse<Map<String, Boolean>> renameTag(@PathVariable long id,
                                                       @Valid @RequestBody Requests.TagUpdateRequest req) {
        entryService.renameTag(id, req.name());
        return ApiResponse.ok(Map.of("updated", true));
    }

    @DeleteMapping("/tags/{id}")
    public ApiResponse<Map<String, Boolean>> deleteTag(@PathVariable long id) {
        entryService.deleteTag(id);
        return ApiResponse.ok(Map.of("deleted", true));
    }

    @GetMapping("/settings")
    public ApiResponse<Map<String, String>> settings() {
        return ApiResponse.ok(siteSettingService.getPublicSettings());
    }

    @PutMapping("/settings")
    public ApiResponse<Map<String, String>> updateSettings(@Valid @RequestBody Requests.SettingsUpdateRequest req) {
        return ApiResponse.ok(siteSettingService.updateSettings(req.settings()));
    }
}
