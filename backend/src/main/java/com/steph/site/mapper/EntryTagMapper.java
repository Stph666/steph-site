package com.steph.site.mapper;

import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import com.steph.site.entity.EntryTagEntity;
import org.apache.ibatis.annotations.Delete;
import org.apache.ibatis.annotations.Param;

import java.util.List;

public interface EntryTagMapper extends BaseMapper<EntryTagEntity> {

    @Delete("DELETE FROM entry_tags WHERE entry_id = #{entryId}")
    int deleteByEntry(@Param("entryId") Long entryId);

    int batchInsert(@Param("rows") List<EntryTagEntity> rows);
}
