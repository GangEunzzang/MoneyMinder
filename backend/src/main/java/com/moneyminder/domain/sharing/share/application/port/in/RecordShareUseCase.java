package com.moneyminder.domain.sharing.share.application.port.in;

import com.moneyminder.domain.sharing.share.application.port.in.dto.request.RecordShareServiceDateReq;
import com.moneyminder.domain.sharing.share.application.port.in.dto.request.RecordShareServiceDeletedReq;
import com.moneyminder.domain.sharing.share.application.port.in.dto.request.RecordShareServiceRecordReq;
import com.moneyminder.domain.sharing.share.application.port.in.dto.request.RecordShareServiceRuleReq;
import com.moneyminder.domain.sharing.share.application.port.in.dto.request.RecordShareServiceShareReq;
import com.moneyminder.domain.sharing.share.application.port.in.dto.request.ShareServiceMemberLeftReq;
import com.moneyminder.domain.sharing.share.application.port.in.dto.request.ShareServiceWithdrawReq;
import com.moneyminder.domain.sharing.share.application.port.in.dto.response.RecordShareRes;

public interface RecordShareUseCase {

    RecordShareRes share(RecordShareServiceShareReq request);

    void optOut(RecordShareServiceRecordReq request);

    void shareByRule(RecordShareServiceRuleReq request);

    void changeDate(RecordShareServiceDateReq request);

    void deleteOf(RecordShareServiceDeletedReq request);

    void removeMember(ShareServiceMemberLeftReq request);

    void withdraw(ShareServiceWithdrawReq request);
}
