package com.moneyminder.domain.sharing.share.application.port.in;

import com.moneyminder.domain.sharing.share.application.port.in.dto.request.AutoShareRuleServiceCardReq;
import com.moneyminder.domain.sharing.share.application.port.in.dto.request.AutoShareRuleServiceDeletedReq;
import com.moneyminder.domain.sharing.share.application.port.in.dto.request.AutoShareRuleServiceTurnOnReq;
import com.moneyminder.domain.sharing.share.application.port.in.dto.request.ShareServiceMemberLeftReq;
import com.moneyminder.domain.sharing.share.application.port.in.dto.request.ShareServiceWithdrawReq;
import com.moneyminder.domain.sharing.share.application.port.in.dto.response.AutoShareRuleRes;

public interface AutoShareRuleUseCase {

    AutoShareRuleRes turnOn(AutoShareRuleServiceTurnOnReq request);

    void turnOff(AutoShareRuleServiceCardReq request);

    void deleteOf(AutoShareRuleServiceDeletedReq request);

    void removeMember(ShareServiceMemberLeftReq request);

    void withdraw(ShareServiceWithdrawReq request);
}
