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
    public static final int MAX_REQUEST_KEY_LENGTH = 64;

    private final Long id;
    private final String name;
    private final Long createdBy;
    private String requestKey;
    private boolean deleted;
    private final List<ShareGroupMember> members;
    @Getter(AccessLevel.NONE)
    private final List<ShareGroupEvent> events = new ArrayList<>();

    @Builder
    private ShareGroup(Long id, String name, Long createdBy, String requestKey, boolean deleted,
            List<ShareGroupMember> members) {
        Assert.hasText(name, "name must not be empty");
        Assert.isTrue(name.trim().length() <= MAX_NAME_LENGTH, "name is too long");
        Assert.isTrue(requestKey == null || requestKey.length() <= MAX_REQUEST_KEY_LENGTH, "requestKey is too long");
        Assert.notNull(createdBy, "createdBy must not be null");
        Assert.notNull(members, "members must not be null");
        Assert.isTrue(members.isEmpty() || members.stream().filter(ShareGroupMember::isAdmin).count() == 1,
                "a group with members has exactly one admin");

        this.id = id;
        this.name = name.trim();
        this.createdBy = createdBy;
        this.requestKey = requestKey;
        this.deleted = deleted;
        this.members = new ArrayList<>(members);
        this.members.sort(ShareGroupMember.SENIORITY);
    }

    public static ShareGroup create(String name, Long creatorId, String requestKey, LocalDateTime now) {
        return ShareGroup.builder()
                .name(name)
                .createdBy(creatorId)
                .requestKey(requestKey)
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

    /** 역할과 들어온 순서까지 넘긴다. 받는 사람이 이미 멤버면 겹쳐 넣지 않고 관리자만 넘긴다. */
    public void handOver(Long fromUserId, Long toUserId) {
        ShareGroupMember leaver = requireMember(fromUserId);

        members.remove(leaver);
        forgetRequestKeyOf(leaver);
        findMember(toUserId).ifPresentOrElse(existing -> {
            if (leaver.isAdmin()) {
                existing.promote();
            }
        }, () -> members.add(leaver.handedTo(toUserId)));
        members.sort(ShareGroupMember.SENIORITY);
        events.add(ShareGroupEvent.MemberLeft.of(this, leaver));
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

    /** 관리자가 빠지면 남은 멤버 중 가장 먼저 들어온 사람이 이어받는다. */
    public Optional<ShareGroupMember> nextAdminAfter(Long userId) {
        if (findMember(userId).filter(ShareGroupMember::isAdmin).isEmpty()) {
            return Optional.empty();
        }

        return members.stream().filter(member -> !member.is(userId)).findFirst();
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
        nextAdminAfter(member.getUserId()).ifPresent(ShareGroupMember::promote);
        members.remove(member);
        forgetRequestKeyOf(member);

        if (members.isEmpty()) {
            deleted = true;
        }
    }

    // 만든 사람이 나간 뒤에도 열쇠가 남으면 같은 열쇠로 다시 만들 때 나간 그룹이 걸린다
    private void forgetRequestKeyOf(ShareGroupMember member) {
        if (member.is(createdBy)) {
            requestKey = null;
        }
    }
}
