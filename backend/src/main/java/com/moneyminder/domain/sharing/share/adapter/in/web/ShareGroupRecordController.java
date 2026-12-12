package com.moneyminder.domain.sharing.share.adapter.in.web;

import com.moneyminder.domain.sharing.share.adapter.in.web.dto.ShareGroupRecordsReq;
import com.moneyminder.domain.sharing.share.application.port.in.RecordShareQuery;
import com.moneyminder.domain.sharing.share.application.port.in.dto.response.SharedRecordRes;
import com.moneyminder.global.annotation.CurrentUserId;
import com.moneyminder.global.response.DataResponse;
import jakarta.validation.Valid;
import java.util.List;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.ModelAttribute;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RequiredArgsConstructor
@RequestMapping("/api/v1/share-groups/{groupId}/records")
@RestController
public class ShareGroupRecordController {

    private final RecordShareQuery recordShareQuery;

    @GetMapping
    public DataResponse<List<SharedRecordRes>> getMonth(@CurrentUserId Long userId, @PathVariable Long groupId,
            @Valid @ModelAttribute ShareGroupRecordsReq request) {
        return DataResponse.of(recordShareQuery.getGroupRecords(request.toService(groupId, userId)));
    }
}
