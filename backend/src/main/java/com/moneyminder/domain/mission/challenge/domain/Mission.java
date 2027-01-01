package com.moneyminder.domain.mission.challenge.domain;

import com.moneyminder.domain.mission.challenge.domain.type.MissionPeriod;
import com.moneyminder.domain.mission.challenge.domain.type.MissionStatus;
import com.moneyminder.global.exception.BaseException;
import com.moneyminder.global.exception.ResultCode;
import java.time.LocalDate;
import java.util.List;
import java.util.TreeMap;
import lombok.Builder;
import lombok.Getter;
import org.springframework.util.Assert;

/**
 * 미션의 제목·단위·세는 대상은 앱이 갖고 있는 스펙이다. 서버는 사용자가 무엇을
 * 얼마나 하기로 했는지와 그 진행 상태만 안다.
 */
@Getter
public class Mission {

    public static final int MAX_GOALS = 60;

    private final Long id;
    private final Long userId;
    private final String missionCode;
    private LocalDate startedOn;
    private int target;
    private MissionPeriod period;
    private MissionStatus status;
    private List<MissionGoal> goals;

    @Builder
    private Mission(Long id, Long userId, String missionCode, int target, MissionPeriod period,
            LocalDate startedOn, MissionStatus status, List<MissionGoal> goals) {
        Assert.notNull(userId, "userId must not be null");
        Assert.hasText(missionCode, "missionCode must not be empty");
        Assert.notNull(period, "period must not be null");
        Assert.notNull(startedOn, "startedOn must not be null");

        this.id = id;
        this.userId = userId;
        this.missionCode = missionCode;
        this.target = validateTarget(target);
        this.period = period;
        this.startedOn = startedOn;
        this.status = status == null ? MissionStatus.ACTIVE : status;
        this.goals = goals == null || goals.isEmpty()
                ? List.of(new MissionGoal(startedOn, target, period))
                : List.copyOf(goals);
    }

    public static Mission start(Long userId, String missionCode, MissionChange change, LocalDate requestedStart,
            LocalDate today) {
        Mission mission = Mission.builder()
                .userId(userId)
                .missionCode(missionCode)
                .target(change.target())
                .period(change.period())
                .startedOn(startDateOf(requestedStart, today))
                .status(MissionStatus.ACTIVE)
                .build();
        mission.changeGoal(change, today);

        return mission;
    }

    public void changeGoal(MissionChange change, LocalDate today) {
        Assert.notNull(change.period(), "period must not be null");

        this.target = validateTarget(change.target());
        this.period = change.period();
        this.goals = mergeGoals(change.history(), today);
    }

    private List<MissionGoal> mergeGoals(List<MissionGoal> history, LocalDate today) {
        TreeMap<LocalDate, MissionGoal> byDate = new TreeMap<>();
        goals.forEach(goal -> byDate.put(goal.changedOn(), goal));

        for (MissionGoal goal : history) {
            LocalDate changedOn = goal.changedOn().isAfter(today) ? today : goal.changedOn();
            if (!changedOn.isBefore(startedOn)) {
                byDate.put(changedOn, new MissionGoal(changedOn, goal.target(), goal.period()));
            }
        }

        if (!byDate.lastEntry().getValue().isSameGoal(target, period)) {
            byDate.put(today, new MissionGoal(today, target, period));
        }

        List<MissionGoal> merged = List.copyOf(byDate.values());

        return merged.subList(Math.max(0, merged.size() - MAX_GOALS), merged.size());
    }

    public void stop() {
        this.status = MissionStatus.STOPPED;
    }

    /**
     * 쉬던 기간은 미션이 없던 날이라, 다시 시작한 날부터 새로 센다.
     */
    public void restart(MissionChange change, LocalDate requestedStart, LocalDate today) {
        if (isActive()) {
            throw new BaseException(ResultCode.MISSION_ALREADY_STARTED);
        }

        this.startedOn = startDateOf(requestedStart, today);
        this.goals = List.of(new MissionGoal(startedOn, change.target(), change.period()));
        this.status = MissionStatus.ACTIVE;
        changeGoal(change, today);
    }

    public boolean isActive() {
        return MissionStatus.ACTIVE.equals(status);
    }

    public boolean isOwnedBy(Long userId) {
        return this.userId.equals(userId);
    }

    public void validateOwner(Long userId) {
        if (!isOwnedBy(userId)) {
            throw new BaseException(ResultCode.MISSION_FORBIDDEN);
        }
    }

    /**
     * 완주는 회차가 닫힌 뒤에도 계속 참이라, 회차 키를 남기지 않으면 열 때마다 같은 축하가 다시 뜬다.
     */
    public String periodKeyOf(LocalDate date) {
        return period.periodKeyOf(date);
    }

    public boolean isAchievedBy(int progress) {
        return progress >= target;
    }

    private static LocalDate startDateOf(LocalDate requested, LocalDate today) {
        if (requested == null) {
            return today;
        }

        if (requested.isAfter(today)) {
            throw new BaseException(ResultCode.MISSION_INVALID_STARTED_ON);
        }

        return requested;
    }

    private int validateTarget(int target) {
        if (target < 1) {
            throw new BaseException(ResultCode.MISSION_INVALID_TARGET);
        }

        return target;
    }
}
