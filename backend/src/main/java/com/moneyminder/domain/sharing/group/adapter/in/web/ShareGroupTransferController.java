package com.moneyminder.domain.sharing.group.adapter.in.web;

import com.moneyminder.domain.sharing.group.adapter.in.web.dto.ShareGroupTransferReq;
import com.moneyminder.domain.sharing.group.application.port.in.ShareGroupUseCase;
import com.moneyminder.global.annotation.CurrentUserId;
import com.moneyminder.global.response.DataResponse;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RequiredArgsConstructor
@RequestMapping("/api/v1/share-group-transfers")
@RestController
public class ShareGroupTransferController {

    private final ShareGroupUseCase shareGroupUseCase;

    @PostMapping
    public DataResponse<Void> transfer(@CurrentUserId Long userId, @Valid @RequestBody ShareGroupTransferReq request) {
        shareGroupUseCase.transfer(request.toService(userId));

        return DataResponse.empty();
    }
}
