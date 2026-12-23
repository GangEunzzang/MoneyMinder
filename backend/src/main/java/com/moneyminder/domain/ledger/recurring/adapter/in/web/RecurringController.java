package com.moneyminder.domain.ledger.recurring.adapter.in.web;

import com.moneyminder.domain.ledger.recurring.adapter.in.web.dto.RecurringAutoRecordReq;
import com.moneyminder.domain.ledger.recurring.adapter.in.web.dto.RecurringCreateReq;
import com.moneyminder.domain.ledger.recurring.adapter.in.web.dto.RecurringPatchReq;
import com.moneyminder.domain.ledger.recurring.adapter.in.web.dto.RecurringUpdateReq;
import com.moneyminder.domain.ledger.recurring.application.port.in.RecurringQuery;
import com.moneyminder.domain.ledger.recurring.application.port.in.RecurringUseCase;
import com.moneyminder.domain.ledger.recurring.application.port.in.dto.response.RecurringRes;
import com.moneyminder.global.annotation.CurrentUserId;
import com.moneyminder.global.response.DataResponse;
import jakarta.validation.Valid;
import java.util.List;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@Slf4j
@RequiredArgsConstructor
@RequestMapping("/api/v1/recurrings")
@RestController
public class RecurringController {

    private final RecurringUseCase recurringUseCase;
    private final RecurringQuery recurringQuery;

    @PostMapping
    public DataResponse<RecurringRes> create(@CurrentUserId Long userId,
            @Valid @RequestBody RecurringCreateReq request) {
        return DataResponse.of(recurringUseCase.create(request.toService(userId)));
    }

    @PutMapping("/{recurringId}")
    public DataResponse<RecurringRes> update(@CurrentUserId Long userId, @PathVariable Long recurringId,
            @Valid @RequestBody RecurringUpdateReq request) {
        return DataResponse.of(recurringUseCase.update(request.toService(recurringId, userId)));
    }

    /** 보낸 칸만 고친다. 다른 기기에서 고친 칸을 되돌리지 않는다. */
    @PatchMapping("/{recurringId}")
    public DataResponse<RecurringRes> patch(@CurrentUserId Long userId, @PathVariable Long recurringId,
            @Valid @RequestBody RecurringPatchReq request) {
        return DataResponse.of(recurringUseCase.patch(request.toService(recurringId, userId)));
    }

    @DeleteMapping("/{recurringId}")
    public DataResponse<Void> delete(@CurrentUserId Long userId, @PathVariable Long recurringId) {
        recurringUseCase.delete(recurringId, userId);

        return DataResponse.empty();
    }

    @GetMapping("/{recurringId}")
    public DataResponse<RecurringRes> getById(@CurrentUserId Long userId, @PathVariable Long recurringId) {
        return DataResponse.of(recurringQuery.getById(recurringId, userId));
    }

    @GetMapping
    public DataResponse<List<RecurringRes>> getMine(@CurrentUserId Long userId) {
        return DataResponse.of(recurringQuery.getByUserId(userId));
    }

    /**
     * 결제일이 지난 고정지출을 거래로 만든다. 같은 달에 여러 번 불러도 한 번만 기록된다.
     * 본문이 없으면 이번 달만, includeMissed 를 켜면 빠진 달까지 기록한다.
     */
    @PostMapping("/auto-record")
    public DataResponse<List<RecurringRes>> runAutoRecord(@CurrentUserId Long userId,
            @RequestBody(required = false) RecurringAutoRecordReq request) {
        return DataResponse.of(
                recurringUseCase.runAutoRecord(userId, request != null && request.includeMissed()));
    }
}
