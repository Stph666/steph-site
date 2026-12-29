package com.steph.site.service;

import com.steph.site.config.CacheConfig;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.cache.Cache;
import org.springframework.cache.CacheManager;
import org.springframework.stereotype.Component;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;

@Component
public class PublicCacheInvalidator {

    private static final Logger log = LoggerFactory.getLogger(PublicCacheInvalidator.class);
    private final CacheManager cacheManager;

    public PublicCacheInvalidator(CacheManager cacheManager) {
        this.cacheManager = cacheManager;
    }

    /** Evicts public caches only AFTER the surrounding DB transaction commits successfully. */
    public void evictAfterCommit() {
        if (TransactionSynchronizationManager.isSynchronizationActive()) {
            TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
                @Override
                public void afterCommit() {
                    evictAll();
                }
            });
        } else {
            evictAll();
        }
    }

    public void evictAll() {
        for (String name : CacheConfig.PUBLIC_CACHES) {
            try {
                Cache cache = cacheManager.getCache(name);
                if (cache != null) {
                    cache.clear();
                }
            } catch (RuntimeException ex) {
                log.warn("Cache clear skipped for {} due to cache backend error", name);
            }
        }
    }
}
