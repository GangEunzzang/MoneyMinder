package com.moneyminder.domain.sharing.home.application.port.in;

import com.moneyminder.domain.sharing.home.application.port.in.dto.request.GroupHomeServiceMonthReq;
import com.moneyminder.domain.sharing.home.application.port.in.dto.response.GroupHomeRes;
import com.moneyminder.domain.sharing.home.application.port.in.dto.response.MyShareGroupRes;
import java.util.List;

public interface GroupHomeQuery {

    GroupHomeRes getHome(GroupHomeServiceMonthReq request);

    List<MyShareGroupRes> getMyGroups(Long userId);
}
