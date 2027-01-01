package com.moneyminder.domain.sharing.home.application.service;

import com.moneyminder.domain.sharing.home.application.port.in.LeavePreviewQuery;
import com.moneyminder.domain.sharing.home.application.port.in.dto.request.LeavePreviewServiceReq;
import com.moneyminder.domain.sharing.home.application.port.in.dto.response.LeavePreviewRes;
import com.moneyminder.domain.sharing.home.application.port.out.HomeGroupReader;
import com.moneyminder.domain.sharing.home.application.port.out.HomeShareReader;
import com.moneyminder.domain.sharing.home.domain.HomeGroup;
import com.moneyminder.global.exception.BaseException;
import com.moneyminder.global.exception.ResultCode;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@RequiredArgsConstructor
@Service
public class LeavePreviewService implements LeavePreviewQuery {

    private final HomeGroupReader groupReader;
    private final HomeShareReader shareReader;

    @Override
    @Transactional(readOnly = true)
    public LeavePreviewRes getPreview(LeavePreviewServiceReq request) {
        HomeGroup group = groupReader.getAsMember(request.groupId(), request.requesterId());
        if (!request.isSelf()) {
            groupReader.requireAdmin(request.groupId(), request.requesterId());
        }
        if (group.findMember(request.targetUserId()).isEmpty()) {
            throw new BaseException(ResultCode.SHARE_GROUP_MEMBER_NOT_FOUND);
        }

        return LeavePreviewRes.of(group,
                groupReader.findNextAdminName(request.groupId(), request.targetUserId()).orElse(null),
                shareReader.getMemberExpenses(request.groupId(), request.targetUserId()),
                shareReader.countSharedAssets(request.groupId(), request.targetUserId()),
                shareReader.countAutoShareCards(request.groupId(), request.targetUserId()));
    }
}
