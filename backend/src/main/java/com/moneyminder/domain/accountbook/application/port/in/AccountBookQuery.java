package com.moneyminder.domain.accountbook.application.port.in;

import com.moneyminder.domain.accountbook.application.port.in.dto.request.AccountBookServiceSearchReq;
import com.moneyminder.domain.accountbook.application.port.in.dto.response.AccountBookCategorySummaryRes;
import com.moneyminder.domain.accountbook.application.port.in.dto.response.AccountBookDefaultRes;
import com.moneyminder.domain.accountbook.application.port.in.dto.response.AccountBookMonthSummaryRes;
import com.moneyminder.domain.accountbook.application.port.in.dto.response.AccountBookYearSummaryRes;
import java.time.LocalDate;
import java.util.List;

public interface AccountBookQuery {

    AccountBookDefaultRes getById(Long accountId);

    List<AccountBookDefaultRes> getByUserEmail(String email);

    List<AccountBookDefaultRes> getByUserEmailAndSearch(String email, AccountBookServiceSearchReq searchReq);

    AccountBookMonthSummaryRes getMonthSummary(String email, Integer year, Integer month);

    AccountBookYearSummaryRes getYearSummary(String email, Integer year);

    List<AccountBookCategorySummaryRes> getTotalAmountByCategory(String email, LocalDate startDate,
            LocalDate endDate);
}
