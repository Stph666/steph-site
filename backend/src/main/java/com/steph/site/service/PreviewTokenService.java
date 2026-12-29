package com.steph.site.service;

import com.steph.site.common.BusinessException;
import com.steph.site.config.AppProperties;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;

import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.security.GeneralSecurityException;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.time.Instant;
import java.time.LocalDateTime;
import java.util.Base64;

@Service
public class PreviewTokenService {

    private static final Logger log = LoggerFactory.getLogger(PreviewTokenService.class);
    private static final Base64.Encoder B64 = Base64.getUrlEncoder().withoutPadding();
    private static final Base64.Decoder B64_DEC = Base64.getUrlDecoder();

    private final byte[] secret;
    private final long ttlSeconds;
    private final String publicWebUrl;

    public PreviewTokenService(AppProperties props) {
        String configured = props.previewSecret();
        if (configured == null || configured.length() < 24) {
            byte[] random = new byte[32];
            new SecureRandom().nextBytes(random);
            this.secret = random;
            log.warn("APP_PREVIEW_SECRET missing or shorter than 24 chars; generated ephemeral secret (preview links expire on restart)");
        } else {
            this.secret = configured.getBytes(StandardCharsets.UTF_8);
        }
        long hours = props.previewTtlHours() > 0 ? props.previewTtlHours() : 24L;
        this.ttlSeconds = hours * 3600L;
        this.publicWebUrl = props.publicWebUrl() == null ? "http://localhost:3000" : props.publicWebUrl().replaceAll("/+$", "");
    }

    public record CreatedToken(String token, String url, LocalDateTime expiresAt) {
    }

    public CreatedToken create(long entryId) {
        long exp = Instant.now().getEpochSecond() + ttlSeconds;
        String payload = entryId + "." + exp;
        String rawToken = B64.encodeToString(payload.getBytes(StandardCharsets.UTF_8)) + "." + sign(payload);
        String url = publicWebUrl + "/preview?token=" + URLEncoder.encode(rawToken, StandardCharsets.UTF_8);
        return new CreatedToken(rawToken, url, LocalDateTime.now().plusSeconds(ttlSeconds));
    }

    public long verifyAndGetEntryId(String token) {
        if (token == null || token.length() > 512 || !token.contains(".")) {
            throw new BusinessException(HttpStatus.FORBIDDEN, "INVALID_PREVIEW_TOKEN", "预览链接无效");
        }
        String[] parts = token.split("\\.", -1);
        if (parts.length != 2 || parts[0].isEmpty() || parts[1].isEmpty()) {
            throw new BusinessException(HttpStatus.FORBIDDEN, "INVALID_PREVIEW_TOKEN", "预览链接无效");
        }
        String payload;
        try {
            byte[] decoded = B64_DEC.decode(parts[0]);
            payload = new String(decoded, StandardCharsets.UTF_8);
        } catch (IllegalArgumentException e) {
            throw new BusinessException(HttpStatus.FORBIDDEN, "INVALID_PREVIEW_TOKEN", "预览链接格式无效");
        }
        byte[] expected = hmac(payload);
        boolean validSig;
        try {
            validSig = MessageDigest.isEqual(expected, B64_DEC.decode(parts[1]));
        } catch (IllegalArgumentException e) {
            validSig = false;
        }
        if (!validSig) {
            throw new BusinessException(HttpStatus.FORBIDDEN, "INVALID_PREVIEW_TOKEN", "预览链接签名无效");
        }
        String[] payloadParts = payload.split("\\.", -1);
        if (payloadParts.length != 2) {
            throw new BusinessException(HttpStatus.FORBIDDEN, "INVALID_PREVIEW_TOKEN", "预览链接内容无效");
        }
        try {
            long entryId = Long.parseLong(payloadParts[0]);
            long exp = Long.parseLong(payloadParts[1]);
            if (Instant.now().getEpochSecond() > exp) {
                throw new BusinessException(HttpStatus.GONE, "PREVIEW_EXPIRED", "预览链接已过期，请在后台重新打开预览");
            }
            return entryId;
        } catch (NumberFormatException e) {
            throw new BusinessException(HttpStatus.FORBIDDEN, "INVALID_PREVIEW_TOKEN", "预览链接内容无效");
        }
    }

    private String sign(String payload) {
        return B64.encodeToString(hmac(payload));
    }

    private byte[] hmac(String data) {
        try {
            Mac mac = Mac.getInstance("HmacSHA256");
            mac.init(new SecretKeySpec(secret, "HmacSHA256"));
            return mac.doFinal(data.getBytes(StandardCharsets.UTF_8));
        } catch (GeneralSecurityException e) {
            throw new IllegalStateException("HmacSHA256 unavailable", e);
        }
    }
}
