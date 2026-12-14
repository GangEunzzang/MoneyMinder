package com.moneyminder.domain.sharing.share.application.port.in;

import com.moneyminder.domain.sharing.share.application.port.in.dto.request.AutoShareRuleServiceCardReq;
import com.moneyminder.domain.sharing.share.application.port.in.dto.request.AutoShareRuleServiceGroupReq;
import com.moneyminder.domain.sharing.share.application.port.in.dto.request.AutoShareRuleServicePreviewReq;
import com.moneyminder.domain.sharing.share.application.port.in.dto.request.ShareServiceMemberReq;
import com.moneyminder.domain.sharing.share.application.port.in.dto.response.AutoShareCardRes;
import com.moneyminder.domain.sharing.share.application.port.in.dto.response.AutoSharePreviewRes;
import com.moneyminder.domain.sharing.share.application.port.in.dto.response.AutoShareRuleStateRes;
import java.util.List;

public interface AutoShareRuleQuery {

    AutoShareRuleStateRes getRule(AutoShareRuleServiceCardReq request);

    AutoSharePreviewRes getPreview(AutoShareRuleServicePreviewReq request);

    List<AutoShareCardRes> getMyCards(AutoShareRuleServiceGroupReq request);

    int countMemberRules(ShareServiceMemberReq request);
}
