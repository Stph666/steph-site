package com.steph.site.service;

import com.steph.site.entity.MediaFileEntity;
import org.springframework.web.multipart.MultipartFile;

public interface StorageService {
    MediaFileEntity store(MultipartFile file);

    boolean delete(MediaFileEntity entity);
}
