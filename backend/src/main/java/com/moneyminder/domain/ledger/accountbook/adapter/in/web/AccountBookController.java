package com.moneyminder.domain.ledger.accountbook.adapter.in.web;

import com.moneyminder.domain.ledger.accountbook.adapter.in.web.dto.AccountBookCancelCaptureReq;
import com.moneyminder.domain.ledger.accountbook.adapter.in.web.dto.AccountBookCreateReq;
import com.moneyminder.domain.ledger.accountbook.adapter.in.web.dto.AccountBookUpdateReq;
import com.moneyminder.domain.ledger.accountbook.application.port.in.AccountBookQuery;
import com.moneyminder.domain.ledger.accountbook.application.port.in.AccountBookUseCase;
import com.moneyminder.domain.ledger.accountbook.application.port.in.dto.request.AccountBookServiceSearchReq;
import com.moneyminder.domain.ledger.accountbook.application.port.in.dto.response.AccountBookCategorySummaryRes;
import com.moneyminder.domain.ledger.accountbook.application.port.in.dto.response.AccountBookDefaultRes;
import com.moneyminder.domain.ledger.accountbook.application.port.in.dto.response.AccountBookMonthSummaryRes;
import com.moneyminder.domain.ledger.accountbook.application.port.in.dto.response.AccountBookYearSummaryRes;
import com.moneyminder.global.annotation.CurrentUserId;
import com.moneyminder.global.response.DataResponse;
import jakarta.validation.Valid;
import java.time.LocalDate;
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
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@Slf4j
@RequiredArgsConstructor
@RequestMapping("/api/v1/account-books")
@RestController
public class AccountBookController {

    private final AccountBookUseCase accountBookUseCase;
    private final AccountBookQuery accountBookQuery;

    @PostMapping
    public DataResponse<AccountBookDefaultRes> create(@CurrentUserId Long userId,
            @Valid @RequestBody AccountBookCreateReq request) {
        return DataResponse.of(accountBookUseCase.create(request.toService(userId)));
    }

    @PutMapping("/{accountId}")
    public DataResponse<AccountBookDefaultRes> update(@CurrentUserId Long userId, @PathVariable Long accountId,
            @Valid @RequestBody AccountBookUpdateReq request) {
        return DataResponse.of(accountBookUseCase.update(request.toService(accountId, userId)));
    }

    @DeleteMapping("/{accountId}")
    public DataResponse<Void> delete(@CurrentUserId Long userId, @PathVariable Long accountId) {
        accountBookUseCase.delete(accountId, userId);

        return DataResponse.empty();
    }

    @PutMapping("/{accountId}/reviewed")
    public DataResponse<AccountBookDefaultRes> markReviewed(@CurrentUserId Long userId,
            @PathVariable Long accountId) {
        return DataResponse.of(accountBookUseCase.markReviewed(accountId, userId));
    }

    @PostMapping("/captures/cancel")
    public DataResponse<AccountBookDefaultRes> cancelCapture(@CurrentUserId Long userId,
            @Valid @RequestBody AccountBookCancelCaptureReq request) {
        return DataResponse.of(accountBookUseCase.cancelCapture(request.toService(userId)));
    }

    @GetMapping("/{accountId}")
    public DataResponse<AccountBookDefaultRes> getById(@CurrentUserId Long userId, @PathVariable Long accountId) {
        return DataResponse.of(accountBookQuery.getById(accountId, userId));
    }

    /**
     * 내 거래 목록. 주인은 경로가 아니라 토큰에서 온다.
     */
    @GetMapping
    public DataResponse<List<AccountBookDefaultRes>> getMine(
            @CurrentUserId Long userId,
            @RequestParam(required = false) Long cursorId,
            @RequestParam(required = false) String categoryCode,
            @RequestParam(required = false) LocalDate startDate,
            @RequestParam(required = false) LocalDate endDate,
            @RequestParam(required = false) String memo,
            @RequestParam(required = false) Boolean needsReview
    ) {
        AccountBookServiceSearchReq searchReq = AccountBookServiceSearchReq.from(categoryCode, startDate, endDate, memo,
                cursorId, needsReview);

        return DataResponse.of(accountBookQuery.getByUserIdAndSearch(userId, searchReq));
    }

    @GetMapping("/summaries/yearly")
    public DataResponse<AccountBookYearSummaryRes> getYearlySummary(@CurrentUserId Long userId,
            @RequestParam Integer year) {
        return DataResponse.of(accountBookQuery.getYearSummary(userId, year));
    }

    @GetMapping("/summaries/monthly")
    public DataResponse<AccountBookMonthSummaryRes> getMonthlySummary(@CurrentUserId Long userId,
            @RequestParam Integer year, @RequestParam Integer month) {
        return DataResponse.of(accountBookQuery.getMonthSummary(userId, year, month));
    }

    @GetMapping("/summaries/categories")
    public DataResponse<List<AccountBookCategorySummaryRes>> getCategorySummary(@CurrentUserId Long userId,
            @RequestParam LocalDate startDate, @RequestParam LocalDate endDate) {
        return DataResponse.of(accountBookQuery.getTotalAmountByCategory(userId, startDate, endDate));
    }
}
