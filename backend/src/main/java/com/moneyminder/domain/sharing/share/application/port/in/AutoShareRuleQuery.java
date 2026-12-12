package com.moneyminder.domain.sharing.share.application.port.in;

import com.moneyminder.domain.sharing.share.application.port.in.dto.request.AutoShareRuleServiceCardReq;
import com.moneyminder.domain.sharing.share.application.port.in.dto.request.AutoShareRuleServicePreviewReq;
import com.moneyminder.domain.sharing.share.application.port.in.dto.response.AutoSharePreviewRes;
import com.moneyminder.domain.sharing.share.application.port.in.dto.response.AutoShareRuleStateRes;

public interface AutoShareRuleQuery {

    AutoShareRuleStateRes getRule(AutoShareRuleServiceCardReq request);

    AutoSharePreviewRes getPreview(AutoShareRuleServicePreviewReq request);
}
