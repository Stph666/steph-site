package com.steph.site.entity;

import com.baomidou.mybatisplus.annotation.TableName;

@TableName("entry_tags")
public class EntryTagEntity {
    private Long entryId;
    private Long tagId;
    private Boolean isPrimary;

    public EntryTagEntity() {
    }

    public EntryTagEntity(Long entryId, Long tagId, Boolean isPrimary) {
        this.entryId = entryId;
        this.tagId = tagId;
        this.isPrimary = isPrimary;
    }

    public Long getEntryId() { return entryId; }
    public void setEntryId(Long entryId) { this.entryId = entryId; }
    public Long getTagId() { return tagId; }
    public void setTagId(Long tagId) { this.tagId = tagId; }
    public Boolean getIsPrimary() { return isPrimary; }
    public void setIsPrimary(Boolean isPrimary) { this.isPrimary = isPrimary; }
}
