package com.steph.site.mapper;

import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import com.baomidou.mybatisplus.core.metadata.IPage;
import com.steph.site.entity.EntryEntity;
import org.apache.ibatis.annotations.Param;

import java.time.LocalDateTime;
import java.util.List;

public interface EntryMapper extends BaseMapper<EntryEntity> {

    IPage<EntryEntity> pagePublic(IPage<EntryEntity> page,
                                  @Param("type") String type,
                                  @Param("tag") String tag,
                                  @Param("q") String q,
                                  @Param("featuredOnly") boolean featuredOnly,
                                  @Param("kind") String kind,
                                  @Param("sentinel") LocalDateTime sentinel);

    List<EntryEntity> listFeaturedProjects(@Param("limit") int limit, @Param("sentinel") LocalDateTime sentinel);

    List<EntryEntity> listLatestPublic(@Param("type") String type,
                                       @Param("limit") int limit,
                                       @Param("sentinel") LocalDateTime sentinel);

    EntryEntity selectPublicBySlug(@Param("type") String type,
                                   @Param("slug") String slug,
                                   @Param("sentinel") LocalDateTime sentinel);

    /** Active (non-deleted) entry regardless of status/visibility — only for signed preview tokens and admin. */
    EntryEntity selectActiveById(@Param("id") Long id, @Param("sentinel") LocalDateTime sentinel);

    EntryEntity selectActiveBySlug(@Param("type") String type,
                                   @Param("slug") String slug,
                                   @Param("sentinel") LocalDateTime sentinel);

    IPage<EntryEntity> pageAdmin(IPage<EntryEntity> page,
                                 @Param("type") String type,
                                 @Param("status") String status,
                                 @Param("visibility") String visibility,
                                 @Param("q") String q,
                                 @Param("tag") String tag,
                                 @Param("sentinel") LocalDateTime sentinel);

    IPage<EntryEntity> pageTrash(IPage<EntryEntity> page, @Param("sentinel") LocalDateTime sentinel);

    /** Explicit optimistic lock UPDATE that also supports setting nullable columns to NULL. */
    int updateWithLock(@Param("e") EntryEntity e, @Param("sentinel") LocalDateTime sentinel);

    int softDelete(@Param("id") Long id, @Param("sentinel") LocalDateTime sentinel);

    int restoreFromTrash(@Param("id") Long id,
                         @Param("newSlug") String newSlug,
                         @Param("sentinel") LocalDateTime sentinel);

    int hardDeleteTrashed(@Param("id") Long id, @Param("sentinel") LocalDateTime sentinel);
}
