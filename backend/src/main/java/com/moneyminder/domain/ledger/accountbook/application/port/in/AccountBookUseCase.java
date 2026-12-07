package com.moneyminder.domain.ledger.accountbook.application.port.in;

import com.moneyminder.domain.ledger.accountbook.application.port.in.dto.request.AccountBookServiceAutoRecordReq;
import com.moneyminder.domain.ledger.accountbook.application.port.in.dto.request.AccountBookServiceCancelCaptureReq;
import com.moneyminder.domain.ledger.accountbook.application.port.in.dto.request.AccountBookServiceCreateReq;
import com.moneyminder.domain.ledger.accountbook.application.port.in.dto.request.AccountBookServiceUpdateReq;
import com.moneyminder.domain.ledger.accountbook.application.port.in.dto.response.AccountBookDefaultRes;

public interface AccountBookUseCase {

    AccountBookDefaultRes create(AccountBookServiceCreateReq createRequest);

    AccountBookDefaultRes update(AccountBookServiceUpdateReq updateRequest);

    void delete(Long accountId, Long userId);

    void autoRecord(AccountBookServiceAutoRecordReq request);

    AccountBookDefaultRes markReviewed(Long accountId, Long userId);

    AccountBookDefaultRes cancelCapture(AccountBookServiceCancelCaptureReq request);

    void deleteAllByUser(Long userId);
}
