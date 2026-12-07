package com.moneyminder.domain.ledger.recurring.adapter.in.web;

import com.moneyminder.domain.ledger.recurring.adapter.in.web.dto.RecurringCreateReq;
import com.moneyminder.domain.ledger.recurring.adapter.in.web.dto.RecurringUpdateReq;
import com.moneyminder.domain.ledger.recurring.application.port.in.RecurringQuery;
import com.moneyminder.domain.ledger.recurring.application.port.in.RecurringUseCase;
import com.moneyminder.domain.ledger.recurring.application.port.in.dto.response.RecurringServiceRes;
import com.moneyminder.global.annotation.CurrentUserId;
import com.moneyminder.global.response.DataResponse;
import jakarta.validation.Valid;
import java.util.List;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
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
    public DataResponse<RecurringServiceRes> create(@CurrentUserId Long userId,
            @Valid @RequestBody RecurringCreateReq request) {
        return DataResponse.of(recurringUseCase.create(request.toService(userId)));
    }

    @PutMapping("/{recurringId}")
    public DataResponse<RecurringServiceRes> update(@CurrentUserId Long userId, @PathVariable Long recurringId,
            @Valid @RequestBody RecurringUpdateReq request) {
        return DataResponse.of(recurringUseCase.update(request.toService(recurringId, userId)));
    }

    @DeleteMapping("/{recurringId}")
    public DataResponse<Void> delete(@CurrentUserId Long userId, @PathVariable Long recurringId) {
        recurringUseCase.delete(recurringId, userId);

        return DataResponse.empty();
    }

    @GetMapping("/{recurringId}")
    public DataResponse<RecurringServiceRes> getById(@CurrentUserId Long userId, @PathVariable Long recurringId) {
        return DataResponse.of(recurringQuery.getById(recurringId, userId));
    }

    @GetMapping
    public DataResponse<List<RecurringServiceRes>> getMine(@CurrentUserId Long userId) {
        return DataResponse.of(recurringQuery.getByUserId(userId));
    }

    /**
     * 결제일이 지난 고정지출을 거래로 만든다. 같은 달에 여러 번 불러도 한 번만 기록된다.
     */
    @PostMapping("/auto-record")
    public DataResponse<List<RecurringServiceRes>> runAutoRecord(@CurrentUserId Long userId) {
        return DataResponse.of(recurringUseCase.runAutoRecord(userId));
    }
}
