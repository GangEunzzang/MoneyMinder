package com.moneyminder.domain.sharing.group.adapter.in.web;

import com.moneyminder.domain.sharing.group.adapter.in.web.dto.ShareGroupCreateReq;
import com.moneyminder.domain.sharing.group.application.port.in.ShareGroupQuery;
import com.moneyminder.domain.sharing.group.application.port.in.ShareGroupUseCase;
import com.moneyminder.domain.sharing.group.application.port.in.dto.request.ShareGroupServiceKickReq;
import com.moneyminder.domain.sharing.group.application.port.in.dto.request.ShareGroupServiceLeaveReq;
import com.moneyminder.domain.sharing.group.application.port.in.dto.request.ShareGroupServiceReadReq;
import com.moneyminder.domain.sharing.group.application.port.in.dto.response.ShareGroupMemberRes;
import com.moneyminder.domain.sharing.group.application.port.in.dto.response.ShareGroupRes;
import com.moneyminder.domain.sharing.group.application.port.in.dto.response.ShareGroupSummaryRes;
import com.moneyminder.global.annotation.CurrentUserId;
import com.moneyminder.global.response.DataResponse;
import jakarta.validation.Valid;
import java.util.List;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RequiredArgsConstructor
@RequestMapping("/api/v1/share-groups")
@RestController
public class ShareGroupController {

    private final ShareGroupUseCase shareGroupUseCase;
    private final ShareGroupQuery shareGroupQuery;

    @PostMapping
    public DataResponse<ShareGroupSummaryRes> create(@CurrentUserId Long userId,
            @Valid @RequestBody ShareGroupCreateReq request) {
        return DataResponse.of(shareGroupUseCase.create(request.toService(userId)));
    }

    @GetMapping
    public DataResponse<List<ShareGroupRes>> getMine(@CurrentUserId Long userId) {
        return DataResponse.of(shareGroupQuery.getMyGroups(userId));
    }

    @GetMapping("/{groupId}")
    public DataResponse<ShareGroupSummaryRes> getSummary(@CurrentUserId Long userId, @PathVariable Long groupId) {
        return DataResponse.of(shareGroupQuery.getSummary(readRequest(groupId, userId)));
    }

    @GetMapping("/{groupId}/members")
    public DataResponse<List<ShareGroupMemberRes>> getMembers(@CurrentUserId Long userId,
            @PathVariable Long groupId) {
        return DataResponse.of(shareGroupQuery.getMembers(readRequest(groupId, userId)));
    }

    @DeleteMapping("/{groupId}/members/me")
    public DataResponse<Void> leave(@CurrentUserId Long userId, @PathVariable Long groupId) {
        shareGroupUseCase.leave(ShareGroupServiceLeaveReq.builder()
                .groupId(groupId)
                .userId(userId)
                .build());

        return DataResponse.empty();
    }

    @DeleteMapping("/{groupId}/members/{memberUserId}")
    public DataResponse<Void> kick(@CurrentUserId Long userId, @PathVariable Long groupId,
            @PathVariable Long memberUserId) {
        shareGroupUseCase.kick(ShareGroupServiceKickReq.builder()
                .groupId(groupId)
                .adminId(userId)
                .targetUserId(memberUserId)
                .build());

        return DataResponse.empty();
    }

    private ShareGroupServiceReadReq readRequest(Long groupId, Long userId) {
        return ShareGroupServiceReadReq.builder()
                .groupId(groupId)
                .userId(userId)
                .build();
    }
}
