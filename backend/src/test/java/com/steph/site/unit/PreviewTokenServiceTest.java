package com.steph.site.unit;

import com.steph.site.common.BusinessException;
import com.steph.site.config.AppProperties;
import com.steph.site.service.PreviewTokenService;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;

import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.Base64;

import static org.junit.jupiter.api.Assertions.*;

class PreviewTokenServiceTest {

    private static final String SECRET = "unit-test-preview-secret-0123456789abcdef";
    private static final Base64.Encoder B64 = Base64.getUrlEncoder().withoutPadding();

    private PreviewTokenService service() {
        AppProperties props = new AppProperties(
                "./target/test-uploads", "http://localhost:3000", SECRET, 24, "admin", "password12345", java.util.List.of());
        return new PreviewTokenService(props);
    }

    @Test
    void validTokenRoundTripsEntryId() {
        PreviewTokenService service = service();
        var created = service.create(12345L);
        assertEquals(12345L, service.verifyAndGetEntryId(created.token()));
        assertTrue(created.url().contains("/preview?token="));
    }

    @Test
    void tamperedSignatureRejected() {
        PreviewTokenService service = service();
        String token = service.create(7L).token();
        String tampered = token.substring(0, token.length() - 3) + "abc";
        BusinessException ex = assertThrows(BusinessException.class, () -> service.verifyAndGetEntryId(tampered));
        assertEquals(HttpStatus.FORBIDDEN, ex.getStatus());
    }

    @Test
    void tamperedPayloadRejected() {
        PreviewTokenService service = service();
        String token = service.create(7L).token();
        String[] parts = token.split("\\.");
        String forgedPayload = B64.encodeToString(
                ("999." + (Instant.now().getEpochSecond() + 3600)).getBytes(StandardCharsets.UTF_8));
        BusinessException ex = assertThrows(BusinessException.class,
                () -> service.verifyAndGetEntryId(forgedPayload + "." + parts[1]));
        assertEquals(HttpStatus.FORBIDDEN, ex.getStatus());
    }

    @Test
    void expiredTokenRejectedWith410() throws Exception {
        PreviewTokenService service = service();
        String payload = "42." + (Instant.now().getEpochSecond() - 120);
        String raw = B64.encodeToString(payload.getBytes(StandardCharsets.UTF_8)) + "." + signRaw(payload);
        BusinessException ex = assertThrows(BusinessException.class, () -> service.verifyAndGetEntryId(raw));
        assertEquals(HttpStatus.GONE, ex.getStatus());
        assertEquals("PREVIEW_EXPIRED", ex.getCode());
    }

    private String signRaw(String payload) throws Exception {
        Mac mac = Mac.getInstance("HmacSHA256");
        mac.init(new SecretKeySpec(SECRET.getBytes(StandardCharsets.UTF_8), "HmacSHA256"));
        return B64.encodeToString(mac.doFinal(payload.getBytes(StandardCharsets.UTF_8)));
    }
}
