package com.steph.site.service;

import com.steph.site.common.BusinessException;
import com.steph.site.common.SlugUtils;
import com.steph.site.config.CacheConfig;
import com.steph.site.entity.SiteSettingEntity;
import com.steph.site.mapper.SiteSettingMapper;
import org.springframework.cache.annotation.Cacheable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.Collections;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

@Service
public class SiteSettingService {

    public static final Map<String, String> DEFAULTS;

    static {
        Map<String, String> m = new LinkedHashMap<>();
        m.put("siteName", "Steph");
        m.put("siteDescription", "做代码，也记录具体的生活。");
        m.put("githubUrl", "https://github.com/Stph666");
        m.put("email", "");
        m.put("heroLead", "计算机专业在读，做代码，也记录具体的生活。");
        m.put("heroSub", "这里是我的技术博客、项目作品与日常随笔。把做过的东西讲清楚，也给自己留一块安静写字的地方。");
        m.put("giscusEnabled", "false");
        m.put("giscusRepo", "");
        m.put("giscusRepoId", "");
        m.put("giscusCategory", "");
        m.put("giscusCategoryId", "");
        DEFAULTS = Collections.unmodifiableMap(m);
    }

    private final SiteSettingMapper mapper;
    private final PublicCacheInvalidator cacheInvalidator;

    public SiteSettingService(SiteSettingMapper mapper, PublicCacheInvalidator cacheInvalidator) {
        this.mapper = mapper;
        this.cacheInvalidator = cacheInvalidator;
    }

    @Cacheable(value = CacheConfig.CACHE_SITE, key = "'public'")
    public Map<String, String> getPublicSettings() {
        Map<String, String> result = new LinkedHashMap<>(DEFAULTS);
        List<SiteSettingEntity> rows = mapper.selectList(null);
        for (SiteSettingEntity row : rows) {
            if (DEFAULTS.containsKey(row.getConfigKey()) && row.getConfigValue() != null) {
                result.put(row.getConfigKey(), row.getConfigValue());
            }
        }
        return result;
    }

    @Transactional
    public Map<String, String> updateSettings(Map<String, String> settings) {
        if (settings == null || settings.isEmpty()) {
            return getPublicSettingsUncached();
        }
        for (Map.Entry<String, String> entry : settings.entrySet()) {
            String key = entry.getKey();
            if (!DEFAULTS.containsKey(key)) {
                continue; // Silently ignore unknown keys so future private configs are never exposed via public endpoint
            }
            String value = entry.getValue() == null ? "" : entry.getValue().trim();
            if (value.length() > 1000) {
                throw BusinessException.badRequest("INVALID_SETTING", "配置项 " + key + " 过长");
            }
            switch (key) {
                case "email" -> {
                    if (!value.isEmpty() && !value.matches("^[^@\\s]+@[^@\\s]+\\.[^@\\s]+$")) {
                        throw BusinessException.badRequest("INVALID_EMAIL", "邮箱格式不正确，留空则不显示邮箱链接");
                    }
                }
                case "githubUrl" -> {
                    if (!value.isEmpty()) {
                        SlugUtils.normalizeUrlOrThrow(value, "GitHub 链接");
                    }
                }
                case "giscusEnabled" -> {
                    value = "true".equalsIgnoreCase(value) ? "true" : "false";
                }
                default -> {
                }
            }
            SiteSettingEntity existing = mapper.selectById(key);
            if (existing == null) {
                SiteSettingEntity row = new SiteSettingEntity();
                row.setConfigKey(key);
                row.setConfigValue(value);
                mapper.insert(row);
            } else {
                existing.setConfigValue(value);
                mapper.updateById(existing);
            }
        }
        cacheInvalidator.evictAfterCommit();
        return getPublicSettingsUncached();
    }

    private Map<String, String> getPublicSettingsUncached() {
        Map<String, String> result = new LinkedHashMap<>(DEFAULTS);
        for (SiteSettingEntity row : mapper.selectList(null)) {
            if (DEFAULTS.containsKey(row.getConfigKey()) && row.getConfigValue() != null) {
                result.put(row.getConfigKey(), row.getConfigValue());
            }
        }
        return result;
    }
}
