package com.steph.site.common;

import org.springframework.web.context.request.RequestContextHolder;
import org.springframework.web.context.request.ServletRequestAttributes;

public record ApiResponse<T>(String code, T data, String message, String requestId) {

    public static <T> ApiResponse<T> ok(T data) {
        return new ApiResponse<>("OK", data, "ok", currentRequestId());
    }

    public static <T> ApiResponse<T> fail(String code, String message) {
        return new ApiResponse<>(code, null, message, currentRequestId());
    }

    public static String currentRequestId() {
        if (RequestContextHolder.getRequestAttributes() instanceof ServletRequestAttributes attrs) {
            Object value = attrs.getRequest().getAttribute(RequestIdFilter.REQUEST_ID_ATTR);
            if (value instanceof String s) {
                return s;
            }
        }
        return "-";
    }
}
