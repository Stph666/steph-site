package com.steph.site.config;

import com.fasterxml.jackson.databind.SerializationFeature;
import com.fasterxml.jackson.datatype.jsr310.JavaTimeModule;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.cache.Cache;
import org.springframework.cache.annotation.CachingConfigurer;
import org.springframework.cache.annotation.EnableCaching;
import org.springframework.cache.interceptor.CacheErrorHandler;
import org.springframework.cache.interceptor.SimpleCacheErrorHandler;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.data.redis.cache.RedisCacheConfiguration;
import org.springframework.data.redis.cache.RedisCacheManager;
import org.springframework.data.redis.connection.RedisConnectionFactory;
import org.springframework.data.redis.serializer.GenericJackson2JsonRedisSerializer;
import org.springframework.data.redis.serializer.RedisSerializationContext;
import org.springframework.data.redis.serializer.StringRedisSerializer;

import java.time.Duration;
import java.util.Map;

@Configuration
@EnableCaching
public class CacheConfig implements CachingConfigurer {

    private static final Logger log = LoggerFactory.getLogger(CacheConfig.class);

    public static final String CACHE_SITE = "site";
    public static final String CACHE_HOME = "home";
    public static final String CACHE_TAGS = "tags";
    public static final String CACHE_PUBLIC_LIST = "publicList";
    public static final String CACHE_PUBLIC_DETAIL = "publicDetail";

    public static final java.util.List<String> PUBLIC_CACHES = java.util.List.of(
            CACHE_SITE, CACHE_HOME, CACHE_TAGS, CACHE_PUBLIC_LIST, CACHE_PUBLIC_DETAIL
    );

    @Bean
    public RedisCacheManager cacheManager(RedisConnectionFactory connectionFactory) {
        GenericJackson2JsonRedisSerializer valueSerializer = new GenericJackson2JsonRedisSerializer();
        valueSerializer.configure(mapper -> mapper
                .registerModule(new JavaTimeModule())
                .disable(SerializationFeature.WRITE_DATES_AS_TIMESTAMPS));

        RedisCacheConfiguration defaults = RedisCacheConfiguration.defaultCacheConfig()
                .serializeKeysWith(RedisSerializationContext.SerializationPair.fromSerializer(new StringRedisSerializer()))
                .serializeValuesWith(RedisSerializationContext.SerializationPair.fromSerializer(valueSerializer))
                .disableCachingNullValues()
                .prefixCacheNameWith("steph:cache:")
                .entryTtl(Duration.ofSeconds(60));

        Map<String, RedisCacheConfiguration> configs = Map.of(
                CACHE_SITE, defaults.entryTtl(Duration.ofMinutes(5)),
                CACHE_HOME, defaults.entryTtl(Duration.ofSeconds(60)),
                CACHE_TAGS, defaults.entryTtl(Duration.ofMinutes(5)),
                CACHE_PUBLIC_LIST, defaults.entryTtl(Duration.ofSeconds(60)),
                CACHE_PUBLIC_DETAIL, defaults.entryTtl(Duration.ofSeconds(60))
        );

        return RedisCacheManager.builder(connectionFactory)
                .cacheDefaults(defaults)
                .withInitialCacheConfigurations(configs)
                .build();
    }

    @Override
    public CacheErrorHandler errorHandler() {
        // Redis outage degrades gracefully to database reads/writes instead of failing requests.
        return new SimpleCacheErrorHandler() {
            @Override
            public void handleCacheGetError(RuntimeException e, Cache cache, Object key) {
                log.warn("Redis cache get unavailable (cache={}), falling back to DB: {}", cache.getName(), e.getMessage());
            }

            @Override
            public void handleCachePutError(RuntimeException e, Cache cache, Object key, Object value) {
                log.warn("Redis cache put unavailable (cache={}), skipped: {}", cache.getName(), e.getMessage());
            }

            @Override
            public void handleCacheEvictError(RuntimeException e, Cache cache, Object key) {
                log.warn("Redis cache evict unavailable (cache={}), TTL fallback applies: {}", cache.getName(), e.getMessage());
            }

            @Override
            public void handleCacheClearError(RuntimeException e, Cache cache) {
                log.warn("Redis cache clear unavailable (cache={}), TTL fallback applies: {}", cache.getName(), e.getMessage());
            }
        };
    }
}
