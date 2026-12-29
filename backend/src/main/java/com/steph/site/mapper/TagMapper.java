package com.steph.site.mapper;

import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import com.steph.site.dto.TagView;
import com.steph.site.entity.TagEntity;
import org.apache.ibatis.annotations.Param;

import java.time.LocalDateTime;
import java.util.Collection;
import java.util.List;

public interface TagMapper extends BaseMapper<TagEntity> {

    int insertIgnoreTag(@Param("name") String name, @Param("slug") String slug);

    TagEntity selectByName(@Param("name") String name);

    List<TagView> selectPublicTags(@Param("sentinel") LocalDateTime sentinel);

    List<TagView> selectAdminTags(@Param("sentinel") LocalDateTime sentinel);

    List<TagView> selectTagsByEntryIds(@Param("entryIds") Collection<Long> entryIds);
}
