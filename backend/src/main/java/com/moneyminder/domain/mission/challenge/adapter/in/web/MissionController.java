package com.moneyminder.domain.mission.challenge.adapter.in.web;

import com.moneyminder.domain.mission.challenge.adapter.in.web.dto.MissionStartReq;
import com.moneyminder.domain.mission.challenge.adapter.in.web.dto.MissionUpdateReq;
import com.moneyminder.domain.mission.challenge.application.port.in.MissionQuery;
import com.moneyminder.domain.mission.challenge.application.port.in.MissionUseCase;
import com.moneyminder.domain.mission.challenge.application.port.in.dto.response.MissionRes;
import com.moneyminder.global.annotation.CurrentUserId;
import com.moneyminder.global.response.DataResponse;
import jakarta.validation.Valid;
import java.util.List;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@Slf4j
@RequiredArgsConstructor
@RequestMapping("/api/v1/missions")
@RestController
public class MissionController {

    private final MissionUseCase missionUseCase;
    private final MissionQuery missionQuery;

    @PostMapping
    public DataResponse<MissionRes> start(@CurrentUserId Long userId,
            @Valid @RequestBody MissionStartReq request) {
        return DataResponse.of(missionUseCase.start(request.toService(userId)));
    }

    @PutMapping("/{missionId}")
    public DataResponse<MissionRes> update(@CurrentUserId Long userId, @PathVariable Long missionId,
            @Valid @RequestBody MissionUpdateReq request) {
        return DataResponse.of(missionUseCase.update(request.toService(missionId, userId)));
    }

    /**
     * 미션은 지우지 않고 멈춘다. 다시 시작하면 같은 행을 켜고 시작일을 새로 잡는다.
     */
    @DeleteMapping("/{missionId}")
    public DataResponse<Void> stop(@CurrentUserId Long userId, @PathVariable Long missionId) {
        missionUseCase.stop(missionId, userId);

        return DataResponse.empty();
    }

    @GetMapping("/{missionId}")
    public DataResponse<MissionRes> getById(@CurrentUserId Long userId, @PathVariable Long missionId) {
        return DataResponse.of(missionQuery.getById(missionId, userId));
    }

    @GetMapping
    public DataResponse<List<MissionRes>> getMine(@CurrentUserId Long userId) {
        return DataResponse.of(missionQuery.getByUserId(userId));
    }
}
