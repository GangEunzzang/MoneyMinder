package com.moneyminder.domain.sharing.group.application.service;

import com.moneyminder.domain.sharing.group.application.port.in.ShareInviteQuery;
import com.moneyminder.domain.sharing.group.application.port.in.ShareInviteUseCase;
import com.moneyminder.domain.sharing.group.application.port.in.dto.request.ShareInviteServiceCreateReq;
import com.moneyminder.domain.sharing.group.application.port.in.dto.request.ShareInviteServiceRevokeReq;
import com.moneyminder.domain.sharing.group.application.port.in.dto.request.ShareInviteServiceTokenReq;
import com.moneyminder.domain.sharing.group.application.port.in.dto.response.ShareGroupSummaryRes;
import com.moneyminder.domain.sharing.group.application.port.in.dto.response.ShareInvitePreviewRes;
import com.moneyminder.domain.sharing.group.application.port.in.dto.response.ShareInviteRes;
import com.moneyminder.domain.sharing.group.application.port.out.MemberProfileReader;
import com.moneyminder.domain.sharing.group.application.port.out.ShareGroupInviteRepository;
import com.moneyminder.domain.sharing.group.application.port.out.ShareGroupRepository;
import com.moneyminder.domain.sharing.group.domain.InviteToken;
import com.moneyminder.domain.sharing.group.domain.ShareGroup;
import com.moneyminder.domain.sharing.group.domain.ShareGroupInvite;
import com.moneyminder.domain.sharing.group.domain.ShareGroupMember;
import com.moneyminder.global.exception.BaseException;
import com.moneyminder.global.exception.ResultCode;
import java.time.Clock;
import java.time.LocalDateTime;
import java.util.List;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;

@RequiredArgsConstructor
@Service
public class ShareInviteService implements ShareInviteUseCase, ShareInviteQuery {

    private final ShareGroupRepository groupRepository;
    private final ShareGroupInviteRepository inviteRepository;
    private final MemberProfileReader profileReader;
    private final Clock clock;

    @Override
    @Transactional
    public ShareInviteRes create(ShareInviteServiceCreateReq request) {
        ShareGroup group = groupRepository.get(request.groupId());
        InviteToken token = InviteToken.issue();

        ShareGroupInvite invite = inviteRepository.save(
                ShareGroupInvite.issue(group, request.userId(), token, LocalDateTime.now(clock)));

        return ShareInviteRes.of(invite, token);
    }

    @Override
    @Transactional(isolation = Isolation.READ_COMMITTED)
    public void revoke(ShareInviteServiceRevokeReq request) {
        ShareGroup group = groupRepository.getForUpdate(request.groupId());
        ShareGroupInvite invite = inviteRepository.getById(request.inviteId());

        invite.revoke(group, request.userId());

        inviteRepository.save(invite);
        inviteRepository.revokeAllOf(group.getId());
    }

    @Override
    @Transactional(readOnly = true)
    public ShareInvitePreviewRes getPreview(ShareInviteServiceTokenReq request) {
        ShareGroupInvite invite = usableInvite(request, LocalDateTime.now(clock));
        ShareGroup group = groupRepository.find(invite.getGroupId())
                .orElseThrow(() -> new BaseException(ResultCode.SHARE_INVITE_NOT_FOUND));

        return ShareInvitePreviewRes.of(group, invite, request.userId(),
                profileReader.findProfiles(List.of(invite.getCreatedBy())));
    }

    // 그룹을 잠근 뒤에 초대를 읽는다. 먼저 읽으면 그 사이 끊긴 링크로 들어온다
    @Override
    @Transactional(isolation = Isolation.READ_COMMITTED)
    public ShareGroupSummaryRes accept(ShareInviteServiceTokenReq request) {
        LocalDateTime now = LocalDateTime.now(clock);
        ShareGroup group = groupRepository.findForUpdate(inviteRepository.getGroupIdByToken(request.toToken()))
                .orElseThrow(() -> new BaseException(ResultCode.SHARE_INVITE_NOT_FOUND));
        usableInvite(request, now);

        group.join(request.userId(), now);
        ShareGroup saved = groupRepository.save(group);
        ShareGroupMember me = saved.requireMember(request.userId());

        return ShareGroupSummaryRes.of(saved, me, profileReader.findProfiles(saved.memberUserIds()));
    }

    private ShareGroupInvite usableInvite(ShareInviteServiceTokenReq request, LocalDateTime now) {
        ShareGroupInvite invite = inviteRepository.getByToken(request.toToken());
        invite.validateUsable(now);

        return invite;
    }
}
