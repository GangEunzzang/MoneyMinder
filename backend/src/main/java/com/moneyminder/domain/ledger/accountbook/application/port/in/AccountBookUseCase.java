package com.moneyminder.domain.ledger.accountbook.application.port.in;

import com.moneyminder.domain.ledger.accountbook.application.port.in.dto.request.AccountBookServiceAutoRecordReq;
import com.moneyminder.domain.ledger.accountbook.application.port.in.dto.request.AccountBookServiceCancelCaptureReq;
import com.moneyminder.domain.ledger.accountbook.application.port.in.dto.request.AccountBookServiceCreateReq;
import com.moneyminder.domain.ledger.accountbook.application.port.in.dto.request.AccountBookServiceUpdateReq;
import com.moneyminder.domain.ledger.accountbook.application.port.in.dto.request.AccountBookServiceWithdrawReq;
import com.moneyminder.domain.ledger.accountbook.application.port.in.dto.response.AccountBookRes;

public interface AccountBookUseCase {

    AccountBookRes create(AccountBookServiceCreateReq createRequest);

    AccountBookRes update(AccountBookServiceUpdateReq updateRequest);

    void delete(Long accountId, Long userId);

    void autoRecord(AccountBookServiceAutoRecordReq request);

    AccountBookRes markReviewed(Long accountId, Long userId);

    AccountBookRes cancelCapture(AccountBookServiceCancelCaptureReq request);

    void deleteAllByUser(AccountBookServiceWithdrawReq request);
}
