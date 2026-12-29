package com.steph.site.dto;

public class TagView {
    private Long entryId;
    private Long id;
    private String name;
    private String slug;
    private Boolean primaryTag;
    private Long entryCount;

    public Long getEntryId() { return entryId; }
    public void setEntryId(Long entryId) { this.entryId = entryId; }
    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }
    public String getName() { return name; }
    public void setName(String name) { this.name = name; }
    public String getSlug() { return slug; }
    public void setSlug(String slug) { this.slug = slug; }
    public Boolean getPrimaryTag() { return primaryTag; }
    public void setPrimaryTag(Boolean primaryTag) { this.primaryTag = primaryTag != null && primaryTag; }
    public Long getEntryCount() { return entryCount == null ? 0L : entryCount; }
    public void setEntryCount(Long entryCount) { this.entryCount = entryCount; }
}
