package com.moneyminder.domain.sharing.home.adapter.in.web;

import com.moneyminder.domain.sharing.home.application.port.in.LeavePreviewQuery;
import com.moneyminder.domain.sharing.home.application.port.in.dto.request.LeavePreviewServiceReq;
import com.moneyminder.domain.sharing.home.application.port.in.dto.response.LeavePreviewRes;
import com.moneyminder.global.annotation.CurrentUserId;
import com.moneyminder.global.response.DataResponse;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RequiredArgsConstructor
@RequestMapping("/api/v1/share-groups/{groupId}/members")
@RestController
public class LeavePreviewController {

    private final LeavePreviewQuery leavePreviewQuery;

    @GetMapping("/me/leave-previews")
    public DataResponse<LeavePreviewRes> getMine(@CurrentUserId Long userId, @PathVariable Long groupId) {
        return DataResponse.of(leavePreviewQuery.getPreview(previewRequest(groupId, userId, userId)));
    }

    @GetMapping("/{memberUserId}/leave-previews")
    public DataResponse<LeavePreviewRes> getOfMember(@CurrentUserId Long userId, @PathVariable Long groupId,
            @PathVariable Long memberUserId) {
        return DataResponse.of(leavePreviewQuery.getPreview(previewRequest(groupId, userId, memberUserId)));
    }

    private LeavePreviewServiceReq previewRequest(Long groupId, Long requesterId, Long targetUserId) {
        return LeavePreviewServiceReq.builder()
                .groupId(groupId)
                .requesterId(requesterId)
                .targetUserId(targetUserId)
                .build();
    }
}
