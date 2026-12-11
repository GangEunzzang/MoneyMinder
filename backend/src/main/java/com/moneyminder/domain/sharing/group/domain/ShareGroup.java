package com.moneyminder.domain.sharing.group.domain;

import lombok.Builder;
import lombok.Getter;
import org.springframework.util.Assert;

@Getter
public class ShareGroup {

    public static final int MAX_NAME_LENGTH = 30;

    private final Long id;
    private final String name;
    private final Long createdBy;

    @Builder
    private ShareGroup(Long id, String name, Long createdBy) {
        Assert.hasText(name, "name must not be empty");
        Assert.notNull(createdBy, "createdBy must not be null");

        this.id = id;
        this.name = name.trim();
        this.createdBy = createdBy;
    }

    public static ShareGroup create(String name, Long creatorId) {
        return ShareGroup.builder()
                .name(name)
                .createdBy(creatorId)
                .build();
    }
}
