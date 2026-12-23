package com.moneyminder.domain.mission.mark.application.service;

import com.moneyminder.domain.mission.mark.application.port.in.MissionMarkQuery;
import com.moneyminder.domain.mission.mark.application.port.in.MissionMarkUseCase;
import com.moneyminder.domain.mission.mark.application.port.in.dto.request.MissionMarkServiceReq;
import com.moneyminder.domain.mission.mark.application.port.in.dto.request.MissionMarkServiceWithdrawReq;
import com.moneyminder.domain.mission.mark.application.port.in.dto.response.MissionMarkRes;
import com.moneyminder.domain.mission.mark.application.port.out.MissionMarkRepository;
import com.moneyminder.domain.mission.mark.domain.MissionMark;
import java.util.List;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Slf4j
@RequiredArgsConstructor
@Service
public class MissionMarkService implements MissionMarkUseCase, MissionMarkQuery {

    private final MissionMarkRepository missionMarkRepository;

    /**
     * 여러 기기가 같은 표시를 올린다. 이미 있으면 그대로 둔다.
     */
    @Override
    @Transactional
    public void add(MissionMarkServiceReq request) {
        MissionMark mark = request.toDomain();

        if (!missionMarkRepository.exists(mark.getUserId(), mark.getKind(), mark.getKey())) {
            missionMarkRepository.save(mark);
        }
    }

    @Override
    @Transactional
    public void remove(MissionMarkServiceReq request) {
        missionMarkRepository.delete(request.userId(), request.kind(), request.key());
    }

    @Override
    @Transactional(readOnly = true)
    public List<MissionMarkRes> getByUserId(Long userId) {
        return missionMarkRepository.findByUserId(userId).stream()
                .map(MissionMarkRes::from)
                .toList();
    }

    @Override
    @Transactional
    public void deleteAllByUser(MissionMarkServiceWithdrawReq request) {
        missionMarkRepository.deleteAllByUserId(request.userId());
    }
}
