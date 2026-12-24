package com.moneyminder.domain.sharing.share.adapter.in.web;

import com.moneyminder.domain.sharing.share.adapter.in.web.dto.RecordShareReq;
import com.moneyminder.domain.sharing.share.application.port.in.RecordShareQuery;
import com.moneyminder.domain.sharing.share.application.port.in.RecordShareUseCase;
import com.moneyminder.domain.sharing.share.application.port.in.dto.request.RecordShareServiceRecordReq;
import com.moneyminder.domain.sharing.share.application.port.in.dto.response.RecordShareRes;
import com.moneyminder.global.annotation.CurrentUserId;
import com.moneyminder.global.response.DataResponse;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RequiredArgsConstructor
@RequestMapping("/api/v1/account-books/{accountId}/share")
@RestController
public class RecordShareController {

    private final RecordShareUseCase recordShareUseCase;
    private final RecordShareQuery recordShareQuery;

    @PutMapping
    public DataResponse<RecordShareRes> share(@CurrentUserId Long userId, @PathVariable Long accountId,
            @Valid @RequestBody RecordShareReq request) {
        return DataResponse.of(recordShareUseCase.share(request.toService(accountId, userId)));
    }

    @DeleteMapping
    public DataResponse<Void> optOut(@CurrentUserId Long userId, @PathVariable Long accountId) {
        recordShareUseCase.optOut(recordRequest(accountId, userId));

        return DataResponse.empty();
    }

    @GetMapping
    public DataResponse<RecordShareRes> get(@CurrentUserId Long userId, @PathVariable Long accountId) {
        return DataResponse.of(recordShareQuery.getShare(recordRequest(accountId, userId)));
    }

    private RecordShareServiceRecordReq recordRequest(Long accountId, Long userId) {
        return RecordShareServiceRecordReq.builder()
                .accountId(accountId)
                .userId(userId)
                .build();
    }
}
