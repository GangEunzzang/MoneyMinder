package com.moneyminder.domain.sharing.home.application.port.in;

import com.moneyminder.domain.sharing.home.application.port.in.dto.request.LeavePreviewServiceReq;
import com.moneyminder.domain.sharing.home.application.port.in.dto.response.LeavePreviewRes;

public interface LeavePreviewQuery {

    LeavePreviewRes getPreview(LeavePreviewServiceReq request);
}
