package com.moneyminder.domain.sharing.group.adapter.in.web;

import com.moneyminder.domain.sharing.group.adapter.in.web.dto.ShareInviteTokenReq;
import com.moneyminder.domain.sharing.group.application.port.in.ShareInviteQuery;
import com.moneyminder.domain.sharing.group.application.port.in.ShareInviteUseCase;
import com.moneyminder.domain.sharing.group.application.port.in.dto.request.ShareInviteServiceCreateReq;
import com.moneyminder.domain.sharing.group.application.port.in.dto.request.ShareInviteServiceRevokeReq;
import com.moneyminder.domain.sharing.group.application.port.in.dto.response.ShareGroupSummaryRes;
import com.moneyminder.domain.sharing.group.application.port.in.dto.response.ShareInvitePreviewRes;
import com.moneyminder.domain.sharing.group.application.port.in.dto.response.ShareInviteRes;
import com.moneyminder.global.annotation.CurrentUserId;
import com.moneyminder.global.response.DataResponse;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RequiredArgsConstructor
@RequestMapping("/api/v1")
@RestController
public class ShareInviteController {

    private final ShareInviteUseCase shareInviteUseCase;
    private final ShareInviteQuery shareInviteQuery;

    @PostMapping("/share-groups/{groupId}/invites")
    public DataResponse<ShareInviteRes> create(@CurrentUserId Long userId, @PathVariable Long groupId) {
        return DataResponse.of(shareInviteUseCase.create(ShareInviteServiceCreateReq.builder()
                .groupId(groupId)
                .userId(userId)
                .build()));
    }

    @DeleteMapping("/share-groups/{groupId}/invites/{inviteId}")
    public DataResponse<Void> revoke(@CurrentUserId Long userId, @PathVariable Long groupId,
            @PathVariable Long inviteId) {
        shareInviteUseCase.revoke(ShareInviteServiceRevokeReq.builder()
                .groupId(groupId)
                .inviteId(inviteId)
                .userId(userId)
                .build());

        return DataResponse.empty();
    }

    @PostMapping("/share-invites/previews")
    public DataResponse<ShareInvitePreviewRes> preview(@CurrentUserId Long userId,
            @Valid @RequestBody ShareInviteTokenReq request) {
        return DataResponse.of(shareInviteQuery.getPreview(request.toService(userId)));
    }

    @PostMapping("/share-invites/acceptances")
    public DataResponse<ShareGroupSummaryRes> accept(@CurrentUserId Long userId,
            @Valid @RequestBody ShareInviteTokenReq request) {
        return DataResponse.of(shareInviteUseCase.accept(request.toService(userId)));
    }
}
