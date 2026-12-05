package com.moneyminder.domain.accountbook.application.port.in;

import com.moneyminder.domain.accountbook.application.port.in.dto.request.AccountBookServiceAutoRecordReq;
import com.moneyminder.domain.accountbook.application.port.in.dto.request.AccountBookServiceCreateReq;
import com.moneyminder.domain.accountbook.application.port.in.dto.request.AccountBookServiceUpdateReq;
import com.moneyminder.domain.accountbook.application.port.in.dto.response.AccountBookDefaultRes;

public interface AccountBookUseCase {

    AccountBookDefaultRes create(AccountBookServiceCreateReq createRequest);

    AccountBookDefaultRes update(AccountBookServiceUpdateReq updateRequest);

    void delete(Long accountId, String email);

    void autoRecord(AccountBookServiceAutoRecordReq request);
}
