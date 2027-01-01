package com.moneyminder.domain.mission.mark.adapter.in.web;

import com.moneyminder.domain.mission.mark.adapter.in.web.dto.MissionMarkReq;
import com.moneyminder.domain.mission.mark.application.port.in.MissionMarkQuery;
import com.moneyminder.domain.mission.mark.application.port.in.MissionMarkUseCase;
import com.moneyminder.domain.mission.mark.application.port.in.dto.request.MissionMarkServiceReq;
import com.moneyminder.domain.mission.mark.application.port.in.dto.response.MissionMarkRes;
import com.moneyminder.domain.mission.mark.domain.type.MarkKind;
import com.moneyminder.global.annotation.CurrentUserId;
import com.moneyminder.global.response.DataResponse;
import jakarta.validation.Valid;
import java.util.List;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@Slf4j
@RequiredArgsConstructor
@RequestMapping("/api/v1/mission-marks")
@RestController
public class MissionMarkController {

    private final MissionMarkUseCase missionMarkUseCase;
    private final MissionMarkQuery missionMarkQuery;

    @GetMapping
    public DataResponse<List<MissionMarkRes>> getMine(@CurrentUserId Long userId) {
        return DataResponse.of(missionMarkQuery.getByUserId(userId));
    }

    @PostMapping
    public DataResponse<Void> add(@CurrentUserId Long userId, @Valid @RequestBody MissionMarkReq request) {
        missionMarkUseCase.add(request.toService(userId));

        return DataResponse.empty();
    }

    @DeleteMapping
    public DataResponse<Void> remove(@CurrentUserId Long userId, @RequestParam MarkKind kind,
            @RequestParam String key) {
        missionMarkUseCase.remove(MissionMarkServiceReq.builder()
                .userId(userId)
                .kind(kind)
                .key(key)
                .build());

        return DataResponse.empty();
    }
}
