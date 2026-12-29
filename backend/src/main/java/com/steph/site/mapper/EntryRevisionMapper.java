package com.steph.site.mapper;

import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import com.steph.site.entity.EntryRevisionEntity;
import org.apache.ibatis.annotations.Delete;
import org.apache.ibatis.annotations.Param;
import org.apache.ibatis.annotations.Select;

import java.util.List;

public interface EntryRevisionMapper extends BaseMapper<EntryRevisionEntity> {

    @Select("SELECT id, entry_id, title, summary, status, visibility, created_at " +
            "FROM entry_revisions WHERE entry_id = #{entryId} ORDER BY id DESC LIMIT 10")
    List<EntryRevisionEntity> selectRecentSummaries(@Param("entryId") Long entryId);

    @Select("SELECT * FROM entry_revisions WHERE id = #{id} AND entry_id = #{entryId} LIMIT 1")
    EntryRevisionEntity selectOwned(@Param("id") Long id, @Param("entryId") Long entryId);

    @Select("SELECT created_at FROM entry_revisions WHERE entry_id = #{entryId} ORDER BY id DESC LIMIT 1")
    java.time.LocalDateTime selectLatestCreatedAt(@Param("entryId") Long entryId);

    @Delete("DELETE FROM entry_revisions WHERE entry_id = #{entryId} AND id NOT IN (" +
            "SELECT id FROM (SELECT id FROM entry_revisions WHERE entry_id = #{entryId} ORDER BY id DESC LIMIT 10) AS keep_ids)")
    int deleteBeyondKeepCount(@Param("entryId") Long entryId);

    @Delete("DELETE FROM entry_revisions WHERE entry_id = #{entryId}")
    int deleteAllByEntry(@Param("entryId") Long entryId);
}
