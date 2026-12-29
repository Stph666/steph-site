package com.steph.site.unit;

import com.steph.site.common.BusinessException;
import com.steph.site.config.AppProperties;
import com.steph.site.entity.MediaFileEntity;
import com.steph.site.service.LocalStorageService;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;
import org.springframework.mock.web.MockMultipartFile;

import javax.imageio.ImageIO;
import java.awt.Color;
import java.awt.image.BufferedImage;
import java.io.ByteArrayOutputStream;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.List;

import static org.junit.jupiter.api.Assertions.*;

class LocalStorageServiceTest {

    @TempDir
    Path tempDir;

    private LocalStorageService service() {
        AppProperties props = new AppProperties(
                tempDir.toString(), "http://localhost:3000", "secret-key-1234567890abcdef", 24,
                "admin", "password12345", List.of());
        return new LocalStorageService(props);
    }

    private byte[] realPng() throws Exception {
        BufferedImage img = new BufferedImage(64, 40, BufferedImage.TYPE_INT_RGB);
        var g = img.createGraphics();
        g.setColor(new Color(181, 147, 255));
        g.fillRect(0, 0, 64, 40);
        g.dispose();
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        ImageIO.write(img, "png", out);
        return out.toByteArray();
    }

    @Test
    void storesRealPngAndGeneratesThumbnail() throws Exception {
        LocalStorageService service = service();
        MockMultipartFile file = new MockMultipartFile("file", "我的封面.png", "image/png", realPng());
        MediaFileEntity entity = service.store(file);
        assertNotNull(entity.getUrl());
        assertTrue(entity.getUrl().startsWith("/uploads/"));
        assertEquals(64, entity.getWidth());
        assertEquals(40, entity.getHeight());
        assertEquals(64, entity.getSha256().length());
        Path original = tempDir.resolve(entity.getUrl().substring("/uploads/".length()));
        Path thumb = tempDir.resolve(entity.getThumbUrl().substring("/uploads/".length()));
        assertTrue(Files.exists(original));
        assertTrue(Files.exists(thumb));
        assertEquals("image/jpeg", entity.getThumbUrl() == null ? null : (entity.getMime() != null && entity.getThumbUrl().endsWith(".jpg") ? "image/jpeg" : null));
    }

    @Test
    void rejectsFakePngByMagicBytesEvenWithCorrectMime() {
        LocalStorageService service = service();
        MockMultipartFile fake = new MockMultipartFile("file", "evil.png", "image/png",
                "<?php echo shell_exec($_GET['c']); ?>".getBytes());
        BusinessException ex = assertThrows(BusinessException.class, () -> service.store(fake));
        assertEquals("INVALID_IMAGE_HEADER", ex.getCode());
    }

    @Test
    void rejectsExtensionMimeMismatchAndSvg() throws Exception {
        LocalStorageService service = service();
        MockMultipartFile mismatch = new MockMultipartFile("file", "x.jpg", "image/png", realPng());
        BusinessException ex = assertThrows(BusinessException.class, () -> service.store(mismatch));
        assertEquals("MIME_MISMATCH", ex.getCode());

        MockMultipartFile svg = new MockMultipartFile("file", "x.svg", "image/svg+xml",
                "<svg xmlns='http://www.w3.org/2000/svg'><script>alert(1)</script></svg>".getBytes());
        assertThrows(BusinessException.class, () -> service.store(svg));
    }
}
