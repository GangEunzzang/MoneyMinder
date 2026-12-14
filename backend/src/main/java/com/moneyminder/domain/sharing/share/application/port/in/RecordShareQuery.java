package com.moneyminder.domain.sharing.share.application.port.in;

import com.moneyminder.domain.sharing.share.application.port.in.dto.request.RecordShareServiceGroupMonthReq;
import com.moneyminder.domain.sharing.share.application.port.in.dto.request.RecordShareServiceMyMonthReq;
import com.moneyminder.domain.sharing.share.application.port.in.dto.request.RecordShareServiceRecordReq;
import com.moneyminder.domain.sharing.share.application.port.in.dto.request.ShareServiceMemberReq;
import com.moneyminder.domain.sharing.share.application.port.in.dto.response.GroupSpentRes;
import com.moneyminder.domain.sharing.share.application.port.in.dto.response.MemberExpenseRes;
import com.moneyminder.domain.sharing.share.application.port.in.dto.response.RecordShareRes;
import com.moneyminder.domain.sharing.share.application.port.in.dto.response.SharedRecordRes;
import java.util.List;

public interface RecordShareQuery {

    RecordShareRes getShare(RecordShareServiceRecordReq request);

    List<SharedRecordRes> getGroupRecords(RecordShareServiceGroupMonthReq request);

    List<GroupSpentRes> getMyGroupsSpent(RecordShareServiceMyMonthReq request);

    MemberExpenseRes getMemberExpenses(ShareServiceMemberReq request);
}
