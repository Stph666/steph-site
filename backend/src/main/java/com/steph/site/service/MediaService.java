package com.steph.site.service;

import com.baomidou.mybatisplus.core.toolkit.Wrappers;
import com.baomidou.mybatisplus.extension.plugins.pagination.Page;
import com.steph.site.common.BusinessException;
import com.steph.site.common.PageResult;
import com.steph.site.dto.Views;
import com.steph.site.entity.MediaFileEntity;
import com.steph.site.mapper.MediaFileMapper;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

import java.nio.file.Files;
import java.nio.file.Path;
import java.security.MessageDigest;
import java.util.HexFormat;

@Service
public class MediaService {

    private final MediaFileMapper mapper;
    private final StorageService storageService;
    private final String uploadDir;

    public MediaService(MediaFileMapper mapper, StorageService storageService, com.steph.site.config.AppProperties props) {
        this.mapper = mapper;
        this.storageService = storageService;
        this.uploadDir = props.uploadDir();
    }

    public PageResult<Views.MediaView> page(long page, long size) {
        long safePage = Math.max(1, page);
        long safeSize = size <= 0 ? 24 : Math.min(size, 100);
        var result = mapper.selectPage(new Page<>(safePage, safeSize),
                Wrappers.<MediaFileEntity>lambdaQuery().orderByDesc(MediaFileEntity::getId));
        return new PageResult<>(result.getRecords().stream().map(this::toView).toList(),
                result.getTotal(), result.getCurrent(), result.getSize());
    }

    @Transactional
    public Views.MediaView upload(MultipartFile file) {
        if (file == null || file.isEmpty()) {
            throw BusinessException.badRequest("EMPTY_FILE", "请选择要上传的图片");
        }
        String hash;
        try {
            hash = HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(file.getBytes()));
        } catch (Exception e) {
            throw BusinessException.badRequest("READ_FILE_FAILED", "无法读取文件");
        }

        MediaFileEntity existing = mapper.selectOne(Wrappers.<MediaFileEntity>lambdaQuery().eq(MediaFileEntity::getSha256, hash));
        if (existing != null && physicalExists(existing.getUrl())) {
            return toView(existing); // Instant dedup (秒传): same image content returns original record
        }
        if (existing != null) {
            mapper.deleteById(existing.getId()); // Record exists but files lost on disk -> recreate cleanly
        }

        MediaFileEntity stored = storageService.store(file);
        stored.setSha256(hash);
        try {
            mapper.insert(stored);
        } catch (DuplicateKeyException race) {
            storageService.delete(stored);
            MediaFileEntity winner = mapper.selectOne(Wrappers.<MediaFileEntity>lambdaQuery().eq(MediaFileEntity::getSha256, hash));
            if (winner != null) return toView(winner);
            throw race;
        }
        return toView(stored);
    }

    @Transactional
    public void delete(long id) {
        MediaFileEntity entity = mapper.selectById(id);
        if (entity == null) {
            throw BusinessException.notFound("媒体文件不存在");
        }
        mapper.deleteById(id);
        storageService.delete(entity);
    }

    private boolean physicalExists(String publicUrl) {
        if (publicUrl == null || !publicUrl.startsWith("/uploads/")) return false;
        try {
            Path base = Path.of(uploadDir).toAbsolutePath().normalize();
            Path p = base.resolve(publicUrl.substring("/uploads/".length())).normalize();
            return p.startsWith(base) && Files.exists(p);
        } catch (RuntimeException e) {
            return false;
        }
    }

    private Views.MediaView toView(MediaFileEntity e) {
        return new Views.MediaView(e.getId(), e.getFileName(), e.getUrl(), e.getThumbUrl(),
                e.getMime(), e.getSizeBytes(), e.getWidth(), e.getHeight(), e.getCreatedAt());
    }
}
