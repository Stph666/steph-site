package com.steph.site.service;

import com.steph.site.common.BusinessException;
import com.steph.site.config.AppProperties;
import com.steph.site.entity.MediaFileEntity;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;

import javax.imageio.ImageIO;
import java.awt.Graphics2D;
import java.awt.RenderingHints;
import java.awt.image.BufferedImage;
import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.StandardCopyOption;
import java.security.MessageDigest;
import java.time.LocalDate;
import java.time.format.DateTimeFormatter;
import java.util.HexFormat;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

@Service
public class LocalStorageService implements StorageService {

    private static final Logger log = LoggerFactory.getLogger(LocalStorageService.class);
    private static final long MAX_BYTES = 10L * 1024 * 1024;
    private static final Set<String> ALLOWED_MIMES = Set.of("image/jpeg", "image/png", "image/gif", "image/webp");
    private static final Map<String, String> EXT_TO_MIME = Map.of(
            "jpg", "image/jpeg", "jpeg", "image/jpeg", "png", "image/png",
            "gif", "image/gif", "webp", "image/webp"
    );

    private final Path root;

    public LocalStorageService(AppProperties props) {
        this.root = Path.of(props.uploadDir()).toAbsolutePath().normalize();
        try {
            Files.createDirectories(this.root);
        } catch (IOException e) {
            throw new IllegalStateException("Cannot create upload directory " + this.root, e);
        }
    }

    @Override
    public MediaFileEntity store(MultipartFile file) {
        if (file == null || file.isEmpty()) {
            throw BusinessException.badRequest("EMPTY_FILE", "上传文件不能为空");
        }
        if (file.getSize() > MAX_BYTES) {
            throw BusinessException.badRequest("FILE_TOO_LARGE", "图片大小不能超过 10MB");
        }
        byte[] bytes;
        try {
            bytes = file.getBytes();
        } catch (IOException e) {
            throw BusinessException.badRequest("READ_FILE_FAILED", "读取上传文件失败");
        }

        String originalName = sanitizeOriginalName(file.getOriginalFilename());
        String ext = extensionOf(originalName);
        String expectedMime = EXT_TO_MIME.get(ext);
        if (expectedMime == null) {
            throw BusinessException.badRequest("UNSUPPORTED_FORMAT", "仅支持 JPG、PNG、GIF、WebP 图片");
        }
        String declaredMime = file.getContentType() == null ? "" : file.getContentType().toLowerCase(Locale.ROOT);
        if (!declaredMime.equals(expectedMime)) {
            throw BusinessException.badRequest("MIME_MISMATCH", "文件扩展名与声明的 Content-Type 不一致");
        }
        if (!matchesMagic(bytes, ext)) {
            throw BusinessException.badRequest("INVALID_IMAGE_HEADER", "文件头校验失败：不是有效的图片文件");
        }

        // Decode image pixels to verify it is a real decodable raster image (also blocks polyglot scripts)
        // Read image dimensions from header FIRST to reject decompression bombs before allocating pixels
        readDimensionsGuarded(bytes);
        BufferedImage sourceImage = null;
        if (!"gif".equals(ext)) {
            sourceImage = decode(bytes);
        }

        String sha256 = sha256Hex(bytes);
        String monthFolder = LocalDate.now().format(DateTimeFormatter.ofPattern("yyyy/MM"));
        Path folder = root.resolve(monthFolder).normalize();
        if (!folder.startsWith(root)) {
            throw BusinessException.badRequest("INVALID_PATH", "非法存储路径");
        }
        try {
            Files.createDirectories(folder);
        } catch (IOException e) {
            throw new IllegalStateException("无法创建上传目录", e);
        }

        String baseName = sha256.substring(0, 16) + "-" + UUID.randomUUID().toString().substring(0, 6);
        String extForSave = ext.equals("jpeg") ? "jpg" : ext;
        String relativeName = baseName + "." + extForSave;
        Path dest = folder.resolve(relativeName).normalize();
        try {
            Files.write(dest, bytes);
        } catch (IOException e) {
            throw new IllegalStateException("写入上传文件失败", e);
        }

        String thumbName = baseName + "_thumb.jpg";
        Path thumbPath = folder.resolve(thumbName).normalize();
        Integer width = null;
        Integer height = null;
        if (sourceImage != null) {
            width = sourceImage.getWidth();
            height = sourceImage.getHeight();
            writeJpegThumbnail(sourceImage, thumbPath);
        } else {
            // For GIF keep original as thumb (preserves animation) so no static preview surprise
            try {
                Files.copy(dest, thumbPath, StandardCopyOption.REPLACE_EXISTING);
            } catch (IOException ignored) {
            }
        }

        MediaFileEntity entity = new MediaFileEntity();
        entity.setFileName(originalName);
        entity.setUrl("/uploads/" + monthFolder + "/" + relativeName);
        entity.setThumbUrl("/uploads/" + monthFolder + "/" + thumbName);
        entity.setMime(expectedMime);
        entity.setSizeBytes((long) bytes.length);
        entity.setWidth(width);
        entity.setHeight(height);
        entity.setSha256(sha256);
        return entity;
    }

    public void deletePhysical(MediaFileEntity entity) {
        for (String publicUrl : new String[]{entity.getUrl(), entity.getThumbUrl()}) {
            if (publicUrl == null || !publicUrl.startsWith("/uploads/")) continue;
            Path p = root.resolve(publicUrl.substring("/uploads/".length())).normalize();
            if (p.startsWith(root)) {
                try {
                    Files.deleteIfExists(p);
                } catch (IOException ex) {
                    log.warn("Failed to delete upload file {}: {}", p, ex.getMessage());
                }
            }
        }
    }

    @Override
    public boolean delete(MediaFileEntity entity) {
        deletePhysical(entity);
        return true;
    }

    private static void readDimensionsGuarded(byte[] bytes) {
        try (javax.imageio.stream.ImageInputStream stream = ImageIO.createImageInputStream(new ByteArrayInputStream(bytes))) {
            if (stream == null) {
                throw BusinessException.badRequest("INVALID_IMAGE_CONTENT", "图片格式无法识别");
            }
            var readers = ImageIO.getImageReaders(stream);
            if (!readers.hasNext()) {
                throw BusinessException.badRequest("INVALID_IMAGE_CONTENT", "找不到支持的图片解码器");
            }
            var reader = readers.next();
            try {
                reader.setInput(stream, true, true);
                long w = reader.getWidth(0);
                long h = reader.getHeight(0);
                if (w <= 0 || h <= 0 || w * h > 80_000_000L) {
                    throw BusinessException.badRequest("IMAGE_TOO_LARGE_DIMENSIONS", "图片分辨率过大，请先压缩后再上传");
                }
            } finally {
                reader.dispose();
            }
        } catch (IOException e) {
            throw BusinessException.badRequest("INVALID_IMAGE_CONTENT", "读取图片尺寸失败");
        }
    }

    private static BufferedImage decode(byte[] bytes) {
        try (InputStream in = new ByteArrayInputStream(bytes)) {
            BufferedImage img = ImageIO.read(in);
            if (img == null || img.getWidth() <= 0 || img.getHeight() <= 0) {
                throw BusinessException.badRequest("INVALID_IMAGE_CONTENT", "图片内容无法解码或已损坏");
            }
            // Prevent decompression bomb OOM (> 80MP)
            long pixels = (long) img.getWidth() * img.getHeight();
            if (pixels > 80_000_000L) {
                throw BusinessException.badRequest("IMAGE_TOO_LARGE_DIMENSIONS", "图片分辨率过大，请先压缩后再上传");
            }
            return img;
        } catch (IOException e) {
            throw BusinessException.badRequest("INVALID_IMAGE_CONTENT", "图片解码失败");
        }
    }

    private static void writeJpegThumbnail(BufferedImage source, Path out) {
        int targetMax = 1200;
        int w = source.getWidth();
        int h = source.getHeight();
        double scale = Math.min(1.0, (double) targetMax / Math.max(w, h));
        int tw = Math.max(1, (int) Math.round(w * scale));
        int th = Math.max(1, (int) Math.round(h * scale));
        BufferedImage canvas = new BufferedImage(tw, th, BufferedImage.TYPE_INT_RGB);
        Graphics2D g = canvas.createGraphics();
        g.setRenderingHint(RenderingHints.KEY_INTERPOLATION, RenderingHints.VALUE_INTERPOLATION_BICUBIC);
        g.setRenderingHint(RenderingHints.KEY_RENDERING, RenderingHints.VALUE_RENDER_QUALITY);
        g.setColor(java.awt.Color.WHITE);
        g.fillRect(0, 0, tw, th);
        g.drawImage(source, 0, 0, tw, th, null);
        g.dispose();
        try {
            ImageIO.write(canvas, "jpg", out.toFile());
        } catch (IOException e) {
            throw new IllegalStateException("生成缩略图失败", e);
        }
    }

    private static boolean matchesMagic(byte[] b, String ext) {
        if (b == null || b.length < 12) return false;
        return switch (ext) {
            case "jpg", "jpeg" -> (b[0] & 0xFF) == 0xFF && (b[1] & 0xFF) == 0xD8 && (b[2] & 0xFF) == 0xFF;
            case "png" -> (b[0] & 0xFF) == 0x89 && b[1] == 0x50 && b[2] == 0x4E && b[3] == 0x47
                    && b[4] == 0x0D && b[5] == 0x0A && b[6] == 0x1A && b[7] == 0x0A;
            case "gif" -> b[0] == 'G' && b[1] == 'I' && b[2] == 'F' && b[3] == '8' && (b[4] == '7' || b[4] == '9') && b[5] == 'a';
            case "webp" -> b[0] == 'R' && b[1] == 'I' && b[2] == 'F' && b[3] == 'F'
                    && b[8] == 'W' && b[9] == 'E' && b[10] == 'B' && b[11] == 'P';
            default -> false;
        };
    }

    private static String sanitizeOriginalName(String name) {
        if (name == null || name.isBlank()) return "image";
        String clean = Path.of(name.replace('\\', '/')).getFileName().toString()
                .replaceAll("[^a-zA-Z0-9._\\-\\u4e00-\\u9fff]", "_");
        return clean.length() > 120 ? clean.substring(clean.length() - 120) : clean;
    }

    private static String extensionOf(String filename) {
        int dot = filename.lastIndexOf('.');
        if (dot < 0 || dot == filename.length() - 1) return "";
        return filename.substring(dot + 1).toLowerCase(Locale.ROOT);
    }

    private static String sha256Hex(byte[] data) {
        try {
            return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(data));
        } catch (Exception e) {
            throw new IllegalStateException("SHA-256 unavailable", e);
        }
    }
}
