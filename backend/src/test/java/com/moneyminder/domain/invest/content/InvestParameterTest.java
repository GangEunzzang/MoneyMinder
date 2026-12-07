package com.moneyminder.domain.invest.content;

import static org.assertj.core.api.Assertions.assertThat;

import com.moneyminder.domain.invest.content.domain.InvestContent;
import com.moneyminder.domain.invest.content.domain.InvestParameter;
import com.moneyminder.domain.invest.content.domain.InvestText;
import com.moneyminder.domain.invest.content.domain.type.ParameterType;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

class InvestParameterTest {

    @DisplayName("금액은 0 이상의 정수여야 하고 범위 안이어야 한다.")
    @Test
    void money() {
        assertThat(money("6000000", "1000000", "100000000").isServable()).isTrue();
        assertThat(money("6000000.5", null, null).isServable()).isFalse();
        assertThat(money("-1", null, null).isServable()).isFalse();
        assertThat(money("600", "1000000", "100000000").isServable()).isFalse();
        assertThat(money("900000000", "1000000", "100000000").isServable()).isFalse();
        assertThat(money(null, null, null).isServable()).isFalse();
    }

    @DisplayName("비율은 퍼센트로 잘못 적은 값을 걸러 낸다.")
    @Test
    void rate() {
        assertThat(of(ParameterType.RATE, "0.165", null, "0", "0.5").isServable()).isTrue();
        assertThat(of(ParameterType.RATE, "-0.01", null, "-0.5", "0.5").isServable()).isTrue();
        assertThat(of(ParameterType.RATE, "16.5", null, null, null).isServable()).isFalse();
        assertThat(of(ParameterType.RATE, "0.9", null, "0", "0.5").isServable()).isFalse();
    }

    @DisplayName("글자 값은 비어 있으면 안 된다.")
    @Test
    void text() {
        assertThat(of(ParameterType.TEXT, null, "국세청", null, null).isServable()).isTrue();
        assertThat(of(ParameterType.TEXT, null, " ", null, null).isServable()).isFalse();
        assertThat(of(ParameterType.NUMBER, "60", null, "0", "100").isServable()).isTrue();
    }

    @DisplayName("걸러진 값은 내용에서 빠지고, 판은 내용이 달라질 때만 달라진다.")
    @Test
    void contentVersion() {
        InvestContent base = content(money("6000000", null, null), "문구");
        InvestContent same = content(money("6000000.000000", null, null), "문구");
        InvestContent changedValue = content(money("7000000", null, null), "문구");
        InvestContent changedText = content(money("6000000", null, null), "다른 문구");
        InvestContent broken = content(money("-5", null, null), "문구");

        assertThat(base.version()).isEqualTo(same.version());
        assertThat(base.version()).isNotEqualTo(changedValue.version());
        assertThat(base.version()).isNotEqualTo(changedText.version());
        assertThat(broken.getParameters()).isEmpty();
    }

    private InvestContent content(InvestParameter parameter, String text) {
        return InvestContent.of(List.of(), List.of(), List.of(parameter), List.of(new InvestText("k", text)));
    }

    private InvestParameter money(String value, String min, String max) {
        return of(ParameterType.MONEY, value, null, min, max);
    }

    private InvestParameter of(ParameterType type, String number, String text, String min, String max) {
        return InvestParameter.builder()
                .key("k")
                .type(type)
                .number(decimal(number))
                .text(text)
                .min(decimal(min))
                .max(decimal(max))
                .label("라벨")
                .asOf(LocalDate.of(2026, 12, 6))
                .build();
    }

    private BigDecimal decimal(String value) {
        return value == null ? null : new BigDecimal(value);
    }
}
