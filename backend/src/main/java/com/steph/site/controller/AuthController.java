package com.steph.site.controller;

import com.steph.site.common.ApiResponse;
import com.steph.site.common.BusinessException;
import com.steph.site.dto.Requests;
import com.steph.site.dto.Views;
import com.steph.site.entity.UserEntity;
import com.steph.site.service.AuthService;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.servlet.http.HttpSession;
import jakarta.validation.Valid;
import org.springframework.http.CacheControl;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContext;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.web.authentication.logout.SecurityContextLogoutHandler;
import org.springframework.security.web.context.SecurityContextRepository;
import org.springframework.security.web.csrf.CsrfToken;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/v1/auth")
public class AuthController {

    private final AuthService authService;
    private final SecurityContextRepository securityContextRepository;

    public AuthController(AuthService authService, SecurityContextRepository securityContextRepository) {
        this.authService = authService;
        this.securityContextRepository = securityContextRepository;
    }

    @GetMapping("/csrf")
    public org.springframework.http.ResponseEntity<ApiResponse<Map<String, String>>> csrf(CsrfToken token) {
        return org.springframework.http.ResponseEntity.ok()
                .cacheControl(CacheControl.noStore())
                .body(ApiResponse.ok(Map.of("token", token.getToken(), "headerName", token.getHeaderName())));
    }

    @PostMapping("/login")
    public org.springframework.http.ResponseEntity<ApiResponse<Views.UserView>> login(
            @Valid @RequestBody Requests.LoginRequest req,
            HttpServletRequest request,
            HttpServletResponse response) {
        UserEntity user = authService.authenticate(req, clientIp(request));

        HttpSession oldSession = request.getSession(false);
        if (oldSession != null) {
            oldSession.invalidate();
        }
        HttpSession newSession = request.getSession(true);

        UsernamePasswordAuthenticationToken authentication = new UsernamePasswordAuthenticationToken(
                user.getUsername(), null, List.of(new SimpleGrantedAuthority("ROLE_" + user.getRole())));
        SecurityContext context = SecurityContextHolder.createEmptyContext();
        context.setAuthentication(authentication);
        securityContextRepository.saveContext(context, request, response);
        SecurityContextHolder.setContext(context);
        try {
            return org.springframework.http.ResponseEntity.ok()
                    .cacheControl(CacheControl.noStore())
                    .body(ApiResponse.ok(authService.toUserView(user)));
        } finally {
            SecurityContextHolder.clearContext();
        }
    }

    @PostMapping("/logout")
    public org.springframework.http.ResponseEntity<ApiResponse<Void>> logout(HttpServletRequest request,
                                                                             HttpServletResponse response) {
        SecurityContextLogoutHandler handler = new SecurityContextLogoutHandler();
        handler.logout(request, response, SecurityContextHolder.getContext().getAuthentication());
        SecurityContextHolder.clearContext();
        return org.springframework.http.ResponseEntity.ok()
                .cacheControl(CacheControl.noStore())
                .body(ApiResponse.ok(null));
    }

    @GetMapping("/me")
    public org.springframework.http.ResponseEntity<ApiResponse<Views.UserView>> me() {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        if (auth == null || !auth.isAuthenticated() || "anonymousUser".equals(String.valueOf(auth.getPrincipal()))) {
            throw BusinessException.unauthorized("请先登录");
        }
        UserEntity user = authService.findByUsername(auth.getName());
        if (user == null) {
            throw BusinessException.unauthorized("账号不存在或已失效");
        }
        return org.springframework.http.ResponseEntity.ok()
                .cacheControl(CacheControl.noStore())
                .body(ApiResponse.ok(authService.toUserView(user)));
    }

    @PutMapping("/password")
    public org.springframework.http.ResponseEntity<ApiResponse<Map<String, Boolean>>> changePassword(
            @Valid @RequestBody Requests.ChangePasswordRequest req,
            HttpServletRequest request,
            HttpServletResponse response) {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        if (auth == null || !auth.isAuthenticated() || "anonymousUser".equals(String.valueOf(auth.getPrincipal()))) {
            throw BusinessException.unauthorized("请先登录");
        }
        authService.changePassword(auth.getName(), req);
        new SecurityContextLogoutHandler().logout(request, response, auth);
        SecurityContextHolder.clearContext();
        return org.springframework.http.ResponseEntity.ok()
                .cacheControl(CacheControl.noStore())
                .body(ApiResponse.ok(Map.of("relogin", true)));
    }

    private static String clientIp(HttpServletRequest request) {
        String xff = request.getHeader("X-Forwarded-For");
        if (xff != null && !xff.isBlank()) {
            String first = xff.split(",")[0].trim();
            if (!first.isEmpty()) return first;
        }
        return request.getRemoteAddr();
    }
}
