package com.moneyminder.domain.sharing.group.domain;

import com.moneyminder.global.exception.BaseException;
import com.moneyminder.global.exception.ResultCode;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;
import org.springframework.util.Assert;

public class ShareGroupMembers {

    public static final int MAX_MEMBERS = 10;

    private final Long groupId;
    private final List<ShareGroupMember> members;

    private ShareGroupMembers(Long groupId, List<ShareGroupMember> members) {
        Assert.notNull(groupId, "groupId must not be null");
        Assert.isTrue(members.stream().allMatch(member -> member.getGroupId().equals(groupId)),
                "members must belong to the group");

        this.groupId = groupId;
        this.members = new ArrayList<>(members);
        this.members.sort(ShareGroupMember.SENIORITY);
    }

    public static ShareGroupMembers of(Long groupId, List<ShareGroupMember> members) {
        return new ShareGroupMembers(groupId, members);
    }

    /** 멤버가 아니면 그룹이 있는지도 알려주지 않는다. */
    public ShareGroupMember requireMember(Long userId) {
        return find(userId).orElseThrow(() -> new BaseException(ResultCode.SHARE_GROUP_NOT_FOUND));
    }

    public ShareGroupMember requireAdmin(Long userId) {
        ShareGroupMember member = requireMember(userId);

        if (!member.isAdmin()) {
            throw new BaseException(ResultCode.SHARE_GROUP_ADMIN_ONLY);
        }

        return member;
    }

    public Optional<ShareGroupMember> find(Long userId) {
        return members.stream().filter(member -> member.is(userId)).findFirst();
    }

    public boolean isFull() {
        return members.size() >= MAX_MEMBERS;
    }

    public ShareGroupMember join(Long userId, LocalDateTime now) {
        if (find(userId).isPresent()) {
            throw new IllegalStateException("already a member");
        }

        if (isFull()) {
            throw new BaseException(ResultCode.SHARE_GROUP_FULL);
        }

        ShareGroupMember joined = ShareGroupMember.joining(groupId, userId, now);
        members.add(joined);

        return joined;
    }

    /** 관리자가 나가면 가장 먼저 들어온 멤버가 관리자를 넘겨받는다. 마지막 한 명이 나가면 그룹이 빈다. */
    public Departure leave(Long userId) {
        ShareGroupMember leaver = find(userId)
                .orElseThrow(() -> new BaseException(ResultCode.SHARE_GROUP_MEMBER_NOT_FOUND));
        members.remove(leaver);

        if (members.isEmpty()) {
            return new Departure(leaver, null, true);
        }

        if (!leaver.isAdmin()) {
            return new Departure(leaver, null, false);
        }

        ShareGroupMember successor = members.get(0);
        successor.promote();

        return new Departure(leaver, successor, false);
    }

    public int size() {
        return members.size();
    }

    public List<ShareGroupMember> list() {
        return List.copyOf(members);
    }

    public List<Long> userIds() {
        return members.stream().map(ShareGroupMember::getUserId).toList();
    }

    public record Departure(
            ShareGroupMember leaver,
            ShareGroupMember newAdmin,
            boolean groupEmptied
    ) {

        public Optional<ShareGroupMember> handedOverTo() {
            return Optional.ofNullable(newAdmin);
        }
    }
}
