package com.moneyminder.domain.sharing.group.domain;

import com.moneyminder.domain.sharing.group.domain.event.ShareGroupEvent;
import com.moneyminder.global.exception.BaseException;
import com.moneyminder.global.exception.ResultCode;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;
import lombok.AccessLevel;
import lombok.Builder;
import lombok.Getter;
import org.springframework.util.Assert;

@Getter
public class ShareGroup {

    public static final int MAX_NAME_LENGTH = 30;
    public static final int MAX_MEMBERS = 10;

    private final Long id;
    private final String name;
    private final Long createdBy;
    private boolean deleted;
    private final List<ShareGroupMember> members;
    @Getter(AccessLevel.NONE)
    private final List<ShareGroupEvent> events = new ArrayList<>();

    @Builder
    private ShareGroup(Long id, String name, Long createdBy, boolean deleted, List<ShareGroupMember> members) {
        Assert.hasText(name, "name must not be empty");
        Assert.notNull(createdBy, "createdBy must not be null");
        Assert.notNull(members, "members must not be null");
        Assert.isTrue(members.isEmpty() || members.stream().filter(ShareGroupMember::isAdmin).count() == 1,
                "a group with members has exactly one admin");

        this.id = id;
        this.name = name.trim();
        this.createdBy = createdBy;
        this.deleted = deleted;
        this.members = new ArrayList<>(members);
        this.members.sort(ShareGroupMember.SENIORITY);
    }

    public static ShareGroup create(String name, Long creatorId, LocalDateTime now) {
        return ShareGroup.builder()
                .name(name)
                .createdBy(creatorId)
                .members(List.of(ShareGroupMember.founder(creatorId, now)))
                .build();
    }

    public ShareGroupMember join(Long userId, LocalDateTime now) {
        Optional<ShareGroupMember> existing = findMember(userId);
        if (existing.isPresent()) {
            return existing.get();
        }

        if (isFull()) {
            throw new BaseException(ResultCode.SHARE_GROUP_FULL);
        }

        ShareGroupMember joined = ShareGroupMember.joining(userId, now);
        members.add(joined);
        members.sort(ShareGroupMember.SENIORITY);

        return joined;
    }

    public void leave(Long userId) {
        ShareGroupMember leaver = requireMember(userId);

        remove(leaver);
        events.add(ShareGroupEvent.MemberLeft.of(this, leaver));
    }

    public void kick(Long adminId, Long targetUserId) {
        requireAdmin(adminId);

        if (adminId.equals(targetUserId)) {
            throw new BaseException(ResultCode.SHARE_GROUP_CANNOT_KICK_SELF);
        }

        ShareGroupMember target = findMember(targetUserId)
                .orElseThrow(() -> new BaseException(ResultCode.SHARE_GROUP_MEMBER_NOT_FOUND));

        remove(target);
        events.add(ShareGroupEvent.MemberLeft.of(this, target));
    }

    // 탈퇴는 그 사람의 데이터를 통째로 지우는 길이라 나감 이벤트를 내지 않는다
    public void withdraw(Long userId) {
        findMember(userId).ifPresent(this::remove);
    }

    public ShareGroupMember requireMember(Long userId) {
        return findMember(userId).orElseThrow(() -> new BaseException(ResultCode.SHARE_GROUP_NOT_FOUND));
    }

    public ShareGroupMember requireAdmin(Long userId) {
        ShareGroupMember member = requireMember(userId);

        if (!member.isAdmin()) {
            throw new BaseException(ResultCode.SHARE_GROUP_ADMIN_ONLY);
        }

        return member;
    }

    public Optional<ShareGroupMember> findMember(Long userId) {
        return members.stream().filter(member -> member.is(userId)).findFirst();
    }

    public boolean isFull() {
        return members.size() >= MAX_MEMBERS;
    }

    public int memberCount() {
        return members.size();
    }

    public List<ShareGroupMember> getMembers() {
        return List.copyOf(members);
    }

    public List<Long> memberUserIds() {
        return members.stream().map(ShareGroupMember::getUserId).toList();
    }

    public List<ShareGroupEvent> pullEvents() {
        List<ShareGroupEvent> pulled = List.copyOf(events);
        events.clear();

        return pulled;
    }

    private void remove(ShareGroupMember member) {
        members.remove(member);

        if (members.isEmpty()) {
            deleted = true;
            return;
        }

        if (member.isAdmin()) {
            members.get(0).promote();
        }
    }
}
