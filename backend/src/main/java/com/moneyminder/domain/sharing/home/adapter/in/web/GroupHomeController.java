package com.moneyminder.domain.sharing.home.adapter.in.web;

import com.moneyminder.domain.sharing.home.adapter.in.web.dto.GroupHomeReq;
import com.moneyminder.domain.sharing.home.application.port.in.GroupHomeQuery;
import com.moneyminder.domain.sharing.home.application.port.in.dto.response.GroupHomeRes;
import com.moneyminder.domain.sharing.home.application.port.in.dto.response.MyShareGroupRes;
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
@RequestMapping("/api/v1/share-groups")
@RestController
public class GroupHomeController {

    private final GroupHomeQuery groupHomeQuery;

    @GetMapping
    public DataResponse<List<MyShareGroupRes>> getMine(@CurrentUserId Long userId) {
        return DataResponse.of(groupHomeQuery.getMyGroups(userId));
    }

    @GetMapping("/{groupId}/home")
    public DataResponse<GroupHomeRes> getHome(@CurrentUserId Long userId, @PathVariable Long groupId,
            @Valid @ModelAttribute GroupHomeReq request) {
        return DataResponse.of(groupHomeQuery.getHome(request.toService(groupId, userId)));
    }
}
