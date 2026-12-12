package com.moneyminder.domain.ledger.accountbook.application.port.in;

import com.moneyminder.domain.ledger.accountbook.application.port.in.dto.request.AccountBookServicePaymentMethodMonthReq;
import com.moneyminder.domain.ledger.accountbook.application.port.in.dto.request.AccountBookServiceSearchReq;
import com.moneyminder.domain.ledger.accountbook.application.port.in.dto.response.AccountBookCategorySummaryRes;
import com.moneyminder.domain.ledger.accountbook.application.port.in.dto.response.AccountBookMonthSummaryRes;
import com.moneyminder.domain.ledger.accountbook.application.port.in.dto.response.AccountBookRes;
import com.moneyminder.domain.ledger.accountbook.application.port.in.dto.response.AccountBookShareRes;
import com.moneyminder.domain.ledger.accountbook.application.port.in.dto.response.AccountBookYearSummaryRes;
import java.time.LocalDate;
import java.util.Collection;
import java.util.List;

public interface AccountBookQuery {

    AccountBookRes getById(Long accountId, Long userId);

    List<AccountBookRes> getByUserId(Long userId);

    List<AccountBookRes> getByUserIdAndSearch(Long userId, AccountBookServiceSearchReq searchReq);

    AccountBookMonthSummaryRes getMonthSummary(Long userId, Integer year, Integer month);

    AccountBookYearSummaryRes getYearSummary(Long userId, Integer year);

    List<AccountBookCategorySummaryRes> getTotalAmountByCategory(Long userId, LocalDate startDate,
            LocalDate endDate);

    List<AccountBookShareRes> findByIds(Collection<Long> accountIds);

    List<AccountBookShareRes> findByPaymentMethodInMonth(AccountBookServicePaymentMethodMonthReq request);
}
