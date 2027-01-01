package com.moneyminder.domain.mission.mark.application.port.out;

import com.moneyminder.domain.mission.mark.domain.MissionMark;
import com.moneyminder.domain.mission.mark.domain.type.MarkKind;
import java.util.List;

public interface MissionMarkRepository {

    MissionMark save(MissionMark mark);

    boolean exists(Long userId, MarkKind kind, String key);

    List<MissionMark> findByUserId(Long userId);

    void delete(Long userId, MarkKind kind, String key);

    void deleteAllByUserId(Long userId);
}
