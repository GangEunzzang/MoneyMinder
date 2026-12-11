package com.moneyminder.domain.sharing.group.application.service;

import com.moneyminder.domain.sharing.group.application.port.in.ShareInviteQuery;
import com.moneyminder.domain.sharing.group.application.port.in.ShareInviteUseCase;
import com.moneyminder.domain.sharing.group.application.port.in.dto.request.ShareInviteServiceCreateReq;
import com.moneyminder.domain.sharing.group.application.port.in.dto.request.ShareInviteServiceRevokeReq;
import com.moneyminder.domain.sharing.group.application.port.in.dto.request.ShareInviteServiceTokenReq;
import com.moneyminder.domain.sharing.group.application.port.in.dto.response.ShareGroupSummaryRes;
import com.moneyminder.domain.sharing.group.application.port.in.dto.response.ShareInvitePreviewRes;
import com.moneyminder.domain.sharing.group.application.port.in.dto.response.ShareInviteRes;
import com.moneyminder.domain.sharing.group.application.port.out.MemberNicknameReader;
import com.moneyminder.domain.sharing.group.application.port.out.ShareGroupInviteRepository;
import com.moneyminder.domain.sharing.group.application.port.out.ShareGroupMemberRepository;
import com.moneyminder.domain.sharing.group.application.port.out.ShareGroupRepository;
import com.moneyminder.domain.sharing.group.domain.InviteToken;
import com.moneyminder.domain.sharing.group.domain.ShareGroup;
import com.moneyminder.domain.sharing.group.domain.ShareGroupInvite;
import com.moneyminder.domain.sharing.group.domain.ShareGroupMember;
import com.moneyminder.domain.sharing.group.domain.ShareGroupMembers;
import com.moneyminder.global.exception.BaseException;
import com.moneyminder.global.exception.ResultCode;
import java.time.Clock;
import java.time.LocalDateTime;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@RequiredArgsConstructor
@Service
public class ShareInviteService implements ShareInviteUseCase, ShareInviteQuery {

    private final ShareGroupRepository groupRepository;
    private final ShareGroupMemberRepository memberRepository;
    private final ShareGroupInviteRepository inviteRepository;
    private final MemberNicknameReader nicknameReader;
    private final Clock clock;

    @Override
    @Transactional
    public ShareInviteRes create(ShareInviteServiceCreateReq request) {
        ShareGroupMember admin = memberRepository.getMembers(request.groupId()).requireAdmin(request.userId());
        InviteToken token = InviteToken.issue();

        ShareGroupInvite invite = inviteRepository.save(ShareGroupInvite.issue(admin, token, now()));

        return ShareInviteRes.of(invite, token);
    }

    @Override
    @Transactional
    public void revoke(ShareInviteServiceRevokeReq request) {
        memberRepository.getMembers(request.groupId()).requireAdmin(request.userId());

        ShareGroupInvite invite = inviteRepository.getById(request.inviteId());
        invite.validateBelongsTo(request.groupId());
        invite.revoke();

        inviteRepository.save(invite);
    }

    @Override
    @Transactional(readOnly = true)
    public ShareInvitePreviewRes getPreview(ShareInviteServiceTokenReq request) {
        ShareGroupInvite invite = usableInvite(request.toToken());
        ShareGroup group = groupRepository.findById(invite.getGroupId())
                .orElseThrow(() -> new BaseException(ResultCode.SHARE_INVITE_NOT_FOUND));

        return ShareInvitePreviewRes.of(group, memberRepository.getMembers(group.getId()), invite,
                request.userId());
    }

    /** 10명 제한은 그룹 행을 잠근 채 세어야 동시에 수락해도 넘지 않는다. 이미 멤버면 그대로 성공한다. */
    @Override
    @Transactional
    public ShareGroupSummaryRes accept(ShareInviteServiceTokenReq request) {
        ShareGroupInvite invite = usableInvite(request.toToken());
        ShareGroup group = groupRepository.findByIdForUpdate(invite.getGroupId())
                .orElseThrow(() -> new BaseException(ResultCode.SHARE_INVITE_NOT_FOUND));
        ShareGroupMembers members = memberRepository.getMembersForUpdate(group.getId());

        ShareGroupMember me = members.find(request.userId())
                .orElseGet(() -> memberRepository.save(members.join(request.userId(), now())));

        return ShareGroupSummaryRes.of(group, members, me, nicknameReader.findNicknames(members.userIds()));
    }

    private ShareGroupInvite usableInvite(InviteToken token) {
        ShareGroupInvite invite = inviteRepository.getByToken(token);
        invite.validateUsable(now());

        return invite;
    }

    private LocalDateTime now() {
        return LocalDateTime.now(clock);
    }
}
