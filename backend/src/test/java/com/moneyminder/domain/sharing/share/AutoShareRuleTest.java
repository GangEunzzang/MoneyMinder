package com.moneyminder.domain.sharing.share;

import static org.assertj.core.api.Assertions.assertThat;

import com.moneyminder.domain.sharing.share.domain.AutoShareRule;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

class AutoShareRuleTest {

    @DisplayName("규칙을 켜면 카드 주인과 그룹을 담는다.")
    @Test
    void whenTurnOn_thenRule() {
        AutoShareRule rule = AutoShareRule.turnOn(3L, 7L, 1L);

        assertThat(rule.getPaymentMethodId()).isEqualTo(3L);
        assertThat(rule.getUserId()).isEqualTo(7L);
        assertThat(rule.getGroupId()).isEqualTo(1L);
        assertThat(rule.isOwnedBy(7L)).isTrue();
        assertThat(rule.isOwnedBy(8L)).isFalse();
    }

    @DisplayName("그룹을 바꾸면 같은 규칙이 새 그룹을 가리킨다.")
    @Test
    void whenChangeGroup_thenNewGroup() {
        AutoShareRule rule = AutoShareRule.turnOn(3L, 7L, 1L);

        rule.changeGroup(2L);

        assertThat(rule.getGroupId()).isEqualTo(2L);
        assertThat(rule.getPaymentMethodId()).isEqualTo(3L);
    }
}
