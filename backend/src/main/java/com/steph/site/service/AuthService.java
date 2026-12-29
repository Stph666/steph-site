package com.steph.site.service;

import com.baomidou.mybatisplus.core.toolkit.Wrappers;
import com.steph.site.config.AppProperties;
import com.steph.site.dto.Requests;
import com.steph.site.dto.Views;
import com.steph.site.entity.UserEntity;
import com.steph.site.mapper.UserMapper;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.context.event.EventListener;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;

import java.time.Duration;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

@Service
public class AuthService {

    private static final Logger log = LoggerFactory.getLogger(AuthService.class);
    private static final int MAX_FAILURES = 5;
    private static final long WINDOW_SECONDS = 15 * 60L;
    private static final String FALLBACK_HASH = "$2a$12$7Bl1L3pYzWJvJ7gQmY2j5OaR3n3Q7cJ8m0xYw4r8sT2uV5wX6yZ1aB";

    private final UserMapper userMapper;
    private final PasswordEncoder passwordEncoder;
    private final StringRedisTemplate redis;
    private final AppProperties props;
    private final Map<String, LocalWindow> localWindows = new ConcurrentHashMap<>();

    private record LocalWindow(int count, long resetAtMillis) {
    }

    public AuthService(UserMapper userMapper, PasswordEncoder passwordEncoder,
                       StringRedisTemplate redis, AppProperties props) {
        this.userMapper = userMapper;
        this.passwordEncoder = passwordEncoder;
        this.redis = redis;
        this.props = props;
    }

    @EventListener(ApplicationReadyEvent.class)
    public void ensureInitialAdmin() {
        Long count = userMapper.selectCount(Wrappers.emptyWrapper());
        if (count != null && count > 0) {
            return;
        }
        String initialUsername = props.adminInitialUsername() == null || props.adminInitialUsername().isBlank()
                ? "admin" : props.adminInitialUsername().trim();
        String initialPassword = props.adminInitialPassword();
        if (initialPassword == null || initialPassword.length() < 10) {
            throw new IllegalStateException(
                    "首次启动 users 表为空，必须配置环境变量 ADMIN_INITIAL_PASSWORD（长度至少 10 位）才能初始化站长账号");
        }
        UserEntity u = new UserEntity();
        u.setUsername(initialUsername);
        u.setPasswordHash(passwordEncoder.encode(initialPassword));
        u.setRole("ADMIN");
        userMapper.insert(u);
        log.info("Initialized admin account username={}", initialUsername);
    }

    public UserEntity findByUsername(String username) {
        if (username == null || username.isBlank()) {
            return null;
        }
        return userMapper.selectOne(Wrappers.<UserEntity>lambdaQuery().eq(UserEntity::getUsername, username.trim()));
    }

    public UserEntity authenticate(Requests.LoginRequest req, String clientIp) {
        String key = normalizeIp(clientIp);
        checkRateLimit(key);
        UserEntity user = findByUsername(req.username());
        boolean ok;
        if (user != null) {
            ok = passwordEncoder.matches(req.password(), user.getPasswordHash());
        } else {
            // Constant-ish cost dummy check to avoid username enumeration timing leaks
            passwordEncoder.matches(req.password(), FALLBACK_HASH);
            ok = false;
        }
        if (!ok) {
            recordFailure(key);
            throw new com.steph.site.common.BusinessException(HttpStatus.UNAUTHORIZED, "INVALID_CREDENTIALS", "用户名或密码不正确");
        }
        clearFailures(key);
        return user;
    }

    public Views.UserView toUserView(UserEntity u) {
        return new Views.UserView(u.getId(), u.getUsername(), u.getRole());
    }

    public void changePassword(String username, Requests.ChangePasswordRequest req) {
        UserEntity user = findByUsername(username);
        if (user == null || !passwordEncoder.matches(req.oldPassword(), user.getPasswordHash())) {
            throw new com.steph.site.common.BusinessException(HttpStatus.BAD_REQUEST, "WRONG_PASSWORD", "原密码不正确");
        }
        if (req.newPassword().equals(req.oldPassword())) {
            throw com.steph.site.common.BusinessException.badRequest("SAME_PASSWORD", "新密码不能与原密码相同");
        }
        UserEntity update = new UserEntity();
        update.setId(user.getId());
        update.setPasswordHash(passwordEncoder.encode(req.newPassword()));
        userMapper.updateById(update);
    }

    private String normalizeIp(String ip) {
        if (ip == null || ip.isBlank()) return "unknown";
        return ip.trim().length() > 64 ? ip.trim().substring(0, 64) : ip.trim();
    }

    private String redisKey(String key) {
        return "steph:ratelimit:login:" + key;
    }

    private void checkRateLimit(String key) {
        try {
            String val = redis.opsForValue().get(redisKey(key));
            long fails = val == null ? 0 : Long.parseLong(val);
            if (fails >= MAX_FAILURES) {
                Long ttl = redis.getExpire(redisKey(key));
                long seconds = ttl != null && ttl > 0 ? ttl : WINDOW_SECONDS;
                throw new com.steph.site.common.BusinessException(HttpStatus.TOO_MANY_REQUESTS, "RATE_LIMITED",
                        "登录失败次数过多，请 " + Math.max(1, seconds / 60) + " 分钟后再试");
            }
        } catch (org.springframework.dao.DataAccessException ex) {
            // Redis unavailable -> fallback to local in-memory window so brute-force protection never silently disables
            LocalWindow w = localWindows.get(key);
            if (w != null && w.resetAtMillis() > System.currentTimeMillis() && w.count() >= MAX_FAILURES) {
                throw new com.steph.site.common.BusinessException(HttpStatus.TOO_MANY_REQUESTS, "RATE_LIMITED",
                        "登录失败次数过多，请 15 分钟后再试");
            }
        }
    }

    private void recordFailure(String key) {
        try {
            Long count = redis.opsForValue().increment(redisKey(key));
            if (count != null && count == 1L) {
                redis.expire(redisKey(key), Duration.ofSeconds(WINDOW_SECONDS));
            }
        } catch (org.springframework.dao.DataAccessException ex) {
            long now = System.currentTimeMillis();
            localWindows.compute(key, (k, old) -> {
                if (old == null || old.resetAtMillis() <= now) {
                    return new LocalWindow(1, now + WINDOW_SECONDS * 1000L);
                }
                return new LocalWindow(old.count() + 1, old.resetAtMillis());
            });
        }
    }

    private void clearFailures(String key) {
        try {
            redis.delete(redisKey(key));
        } catch (org.springframework.dao.DataAccessException ignored) {
            localWindows.remove(key);
        }
    }
}
