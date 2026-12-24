package com.moneyminder.domain.mission.challenge;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.moneyminder.domain.mission.challenge.domain.Mission;
import com.moneyminder.domain.mission.challenge.domain.MissionChange;
import com.moneyminder.domain.mission.challenge.domain.MissionGoal;
import com.moneyminder.domain.mission.challenge.domain.type.MissionPeriod;
import com.moneyminder.global.exception.BaseException;
import com.moneyminder.global.exception.ResultCode;
import java.time.LocalDate;
import java.util.List;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Nested;
import org.junit.jupiter.api.Test;

class MissionTest {

    private Mission 무지출(MissionPeriod period) {
        return Mission.start(1L, "no-spend", 바꿈(4, period), LocalDate.of(2026, 3, 1), LocalDate.of(2026, 3, 1));
    }

    private static MissionChange 바꿈(int target, MissionPeriod period, MissionGoal... history) {
        return new MissionChange(target, period, List.of(history));
    }

    @Nested
    class 회차키 {

        @DisplayName("주간 미션은 같은 주면 같은 키를 준다.")
        @Test
        void whenSameWeek_thenSameKey() {
            Mission mission = 무지출(MissionPeriod.WEEK);

            String monday = mission.periodKeyOf(LocalDate.of(2026, 3, 2));
            String friday = mission.periodKeyOf(LocalDate.of(2026, 3, 6));
            String nextWeek = mission.periodKeyOf(LocalDate.of(2026, 3, 10));

            assertThat(monday).isEqualTo(friday);
            assertThat(monday).isNotEqualTo(nextWeek);
        }

        @DisplayName("월간 미션은 달이 바뀌면 키가 바뀐다.")
        @Test
        void whenMonthChanges_thenKeyChanges() {
            Mission mission = 무지출(MissionPeriod.MONTH);

            assertThat(mission.periodKeyOf(LocalDate.of(2026, 3, 31)))
                    .isNotEqualTo(mission.periodKeyOf(LocalDate.of(2026, 4, 1)));
        }

        @DisplayName("계속되는 미션은 회차가 하나뿐이다.")
        @Test
        void whenForever_thenSingleKey() {
            Mission mission = 무지출(MissionPeriod.FOREVER);

            assertThat(mission.periodKeyOf(LocalDate.of(2026, 3, 1)))
                    .isEqualTo(mission.periodKeyOf(LocalDate.of(2027, 9, 30)));
        }
    }

    @Nested
    class 진행 {

        @DisplayName("목표에 닿으면 달성이다.")
        @Test
        void whenProgressReachesTarget_thenAchieved() {
            Mission mission = 무지출(MissionPeriod.WEEK);

            assertThat(mission.isAchievedBy(3)).isFalse();
            assertThat(mission.isAchievedBy(4)).isTrue();
            assertThat(mission.isAchievedBy(5)).isTrue();
        }

        @DisplayName("멈춘 미션을 다시 시작하면 시작일과 목표 이력을 새로 잡는다.")
        @Test
        void whenRestarted_thenStartsOver() {
            Mission mission = 무지출(MissionPeriod.WEEK);

            mission.stop();
            assertThat(mission.isActive()).isFalse();

            mission.restart(바꿈(3, MissionPeriod.WEEK), null, LocalDate.of(2026, 4, 6));
            assertThat(mission.isActive()).isTrue();
            assertThat(mission.getStartedOn()).isEqualTo(LocalDate.of(2026, 4, 6));
            assertThat(mission.getGoals())
                    .containsExactly(new MissionGoal(LocalDate.of(2026, 4, 6), 3, MissionPeriod.WEEK));
        }

        @DisplayName("하고 있는 미션은 다시 시작할 수 없고, 시작일은 오늘보다 뒤일 수 없다.")
        @Test
        void whenActiveOrFuture_thenRejected() {
            LocalDate today = LocalDate.of(2026, 4, 6);

            assertThatThrownBy(() -> 무지출(MissionPeriod.WEEK).restart(바꿈(3, MissionPeriod.WEEK), null, today))
                    .hasFieldOrPropertyWithValue("resultCode", ResultCode.MISSION_ALREADY_STARTED);
            assertThatThrownBy(() -> Mission.start(1L, "no-spend", 바꿈(3, MissionPeriod.WEEK), today.plusDays(1), today))
                    .hasFieldOrPropertyWithValue("resultCode", ResultCode.MISSION_INVALID_STARTED_ON);
        }

        @DisplayName("목표가 0 이하면 만들 수 없다.")
        @Test
        void whenTargetNotPositive_thenThrow() {
            assertThatThrownBy(() -> Mission.start(1L, "no-spend", 바꿈(0, MissionPeriod.WEEK), null, LocalDate.now()))
                    .isInstanceOf(BaseException.class);
        }
    }

    @Nested
    class 목표_이력 {

        private static final LocalDate TODAY = LocalDate.of(2026, 3, 11);

        private MissionGoal 목표(int day, int target) {
            return new MissionGoal(LocalDate.of(2026, 3, day), target, MissionPeriod.WEEK);
        }

        @DisplayName("이력을 보내지 않는 앱이 목표를 바꾸면 바꾼 날과 함께 옛 목표가 남는다.")
        @Test
        void whenChangedWithoutHistory_thenOldGoalKept() {
            Mission mission = 무지출(MissionPeriod.WEEK);

            mission.changeGoal(바꿈(6, MissionPeriod.WEEK), TODAY);

            assertThat(mission.getGoals()).containsExactly(목표(1, 4), 목표(11, 6));
        }

        @DisplayName("끊긴 동안 바꾼 목표는 받은 날이 아니라 바꾼 날로 남는다.")
        @Test
        void whenHistoryGiven_thenKeptByChangedDay() {
            Mission mission = 무지출(MissionPeriod.WEEK);

            mission.changeGoal(바꿈(6, MissionPeriod.WEEK, 목표(1, 4), 목표(3, 5), 목표(8, 6)), TODAY);

            assertThat(mission.getGoals()).containsExactly(목표(1, 4), 목표(3, 5), 목표(8, 6));
        }

        @DisplayName("시작일보다 앞선 이력은 버리고 오늘보다 뒤인 이력은 오늘로 당긴다.")
        @Test
        void whenHistoryOutOfRange_thenTrimmed() {
            Mission mission = 무지출(MissionPeriod.WEEK);

            mission.changeGoal(바꿈(6, MissionPeriod.WEEK,
                    new MissionGoal(LocalDate.of(2026, 2, 1), 7, MissionPeriod.WEEK), 목표(12, 6)), TODAY);

            assertThat(mission.getGoals()).containsExactly(목표(1, 4), 목표(11, 6));
        }
    }
}
