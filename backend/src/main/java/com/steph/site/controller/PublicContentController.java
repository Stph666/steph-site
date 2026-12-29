package com.steph.site.controller;

import com.steph.site.common.ApiResponse;
import com.steph.site.dto.Views;
import com.steph.site.service.EntryService;
import com.steph.site.service.SiteSettingService;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.http.CacheControl;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.time.Duration;
import java.util.Map;

@RestController
@RequestMapping("/api/v1/public")
public class PublicContentController {

    private final EntryService entryService;
    private final SiteSettingService siteSettingService;

    public PublicContentController(EntryService entryService, SiteSettingService siteSettingService) {
        this.entryService = entryService;
        this.siteSettingService = siteSettingService;
    }

    @GetMapping("/site")
    public ResponseEntity<ApiResponse<Map<String, String>>> site(HttpServletRequest request) {
        return cachedResponse(siteSettingService.getPublicSettings(), request);
    }

    @GetMapping("/home")
    public ResponseEntity<ApiResponse<Map<String, Object>>> home(HttpServletRequest request) {
        return cachedResponse(entryService.getHome(), request);
    }

    @GetMapping("/entries")
    public ResponseEntity<ApiResponse<com.steph.site.common.PageResult<Views.EntrySummary>>> entries(
            @RequestParam(required = false) String type,
            @RequestParam(required = false) String tag,
            @RequestParam(required = false) String q,
            @RequestParam(required = false) Boolean featured,
            @RequestParam(required = false) String kind,
            @RequestParam(defaultValue = "1") long page,
            @RequestParam(defaultValue = "12") long size,
            HttpServletRequest request) {
        return cachedResponse(entryService.pagePublic(type, tag, q, featured, kind, page, size), request);
    }

    @GetMapping("/tags")
    public ResponseEntity<ApiResponse<java.util.List<com.steph.site.dto.TagView>>> tags(HttpServletRequest request) {
        return cachedResponse(entryService.listPublicTags(), request);
    }

    @GetMapping("/entries/{type}/{slug}")
    public ResponseEntity<ApiResponse<Views.EntryDetail>> detail(@PathVariable String type,
                                                                 @PathVariable String slug,
                                                                 HttpServletRequest request) {
        return cachedResponse(entryService.getPublicDetail(type, slug), request);
    }

    @GetMapping("/preview")
    public ResponseEntity<ApiResponse<Views.EntryDetail>> preview(@RequestParam String token) {
        return ResponseEntity.ok()
                .cacheControl(CacheControl.noStore())
                .body(ApiResponse.ok(entryService.previewByToken(token)));
    }

    private <T> ResponseEntity<ApiResponse<T>> cachedResponse(T data, HttpServletRequest request) {
        String etag = "\"pub-" + Integer.toHexString(data.hashCode()) + "\"";
        CacheControl cc = CacheControl.maxAge(Duration.ofSeconds(30)).cachePublic();
        String inm = request.getHeader("If-None-Match");
        if (inm != null && (inm.equals(etag) || inm.contains(etag))) {
            return ResponseEntity.status(HttpStatus.NOT_MODIFIED).eTag(etag).cacheControl(cc).build();
        }
        return ResponseEntity.ok().eTag(etag).cacheControl(cc).body(ApiResponse.ok(data));
    }
}
