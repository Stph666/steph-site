package com.steph.site.controller;

import com.steph.site.common.ApiResponse;
import com.steph.site.common.PageResult;
import com.steph.site.dto.Views;
import com.steph.site.service.MediaService;
import org.springframework.http.MediaType;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

import java.util.Map;

@RestController
@RequestMapping("/api/v1/admin/media")
public class MediaController {

    private final MediaService mediaService;

    public MediaController(MediaService mediaService) {
        this.mediaService = mediaService;
    }

    @GetMapping
    public ApiResponse<PageResult<Views.MediaView>> list(@RequestParam(defaultValue = "1") long page,
                                                         @RequestParam(defaultValue = "24") long size) {
        return ApiResponse.ok(mediaService.page(page, size));
    }

    @PostMapping(value = "/upload", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ApiResponse<Views.MediaView> upload(@RequestParam("file") MultipartFile file) {
        return ApiResponse.ok(mediaService.upload(file));
    }

    @DeleteMapping("/{id}")
    public ApiResponse<Map<String, Boolean>> delete(@PathVariable long id) {
        mediaService.delete(id);
        return ApiResponse.ok(Map.of("deleted", true));
    }
}
