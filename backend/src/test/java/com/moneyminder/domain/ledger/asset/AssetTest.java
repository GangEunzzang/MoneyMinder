package com.moneyminder.domain.ledger.asset;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.moneyminder.domain.ledger.asset.domain.Asset;
import com.moneyminder.domain.ledger.asset.domain.AssetChange;
import com.moneyminder.domain.ledger.asset.domain.type.AssetKind;
import com.moneyminder.global.exception.ResultCode;
import java.math.BigInteger;
import java.time.LocalDate;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

class AssetTest {

    private static final LocalDate DEC_1 = LocalDate.of(2026, 12, 1);

    @DisplayName("이름 · 금액 · 기준일 · 종류로 자산을 만들고, 고치면 네 값이 모두 바뀐다.")
    @Test
    void whenCreateAndUpdate_thenValuesChange() {
        Asset asset = Asset.create(1L, change("내 파킹통장", 1_240_000, DEC_1, AssetKind.BANK), null);

        asset.update(change("청년도약계좌", 8_400_000, DEC_1.plusDays(9), AssetKind.SAVINGS));

        assertThat(asset.getUserId()).isEqualTo(1L);
        assertThat(asset.getName()).isEqualTo("청년도약계좌");
        assertThat(asset.getAmount()).isEqualTo(BigInteger.valueOf(8_400_000));
        assertThat(asset.getAsOf()).isEqualTo(DEC_1.plusDays(9));
        assertThat(asset.getKind()).isEqualTo(AssetKind.SAVINGS);
    }

    @DisplayName("금액은 0원이어도 되지만 음수는 거부한다.")
    @Test
    void whenNegativeAmount_thenRejected() {
        Asset empty = Asset.create(1L, change("비상금", 0, DEC_1, AssetKind.CASH), null);

        assertThat(empty.getAmount()).isZero();
        assertThatThrownBy(() -> Asset.create(1L, change("비상금", -1, DEC_1, AssetKind.CASH), null))
                .extracting("resultCode").isEqualTo(ResultCode.ASSET_INVALID_AMOUNT);
        assertThatThrownBy(() -> empty.update(change("비상금", -1, DEC_1, AssetKind.CASH)))
                .extracting("resultCode").isEqualTo(ResultCode.ASSET_INVALID_AMOUNT);
        assertThat(empty.getAmount()).isZero();
    }

    @DisplayName("이름이 비었거나 20자를 넘으면 거부한다.")
    @Test
    void whenBadName_thenRejected() {
        assertThatThrownBy(() -> Asset.create(1L, change(" ", 1_000, DEC_1, AssetKind.BANK), null))
                .extracting("resultCode").isEqualTo(ResultCode.INVALID_INPUT_VALUE);
        assertThatThrownBy(() -> Asset.create(1L, change("가".repeat(21), 1_000, DEC_1, AssetKind.BANK), null))
                .extracting("resultCode").isEqualTo(ResultCode.INVALID_INPUT_VALUE);
    }

    @DisplayName("주인이 아니면 접근을 거부한다.")
    @Test
    void whenNotOwner_thenForbidden() {
        Asset asset = Asset.create(1L, change("내 파킹통장", 1_000, DEC_1, AssetKind.BANK), null);

        assertThat(asset.isOwnedBy(1L)).isTrue();
        assertThatThrownBy(() -> asset.validateOwner(2L))
                .extracting("resultCode").isEqualTo(ResultCode.ASSET_FORBIDDEN);
    }

    private static AssetChange change(String name, long amount, LocalDate asOf, AssetKind kind) {
        return AssetChange.builder()
                .name(name)
                .amount(BigInteger.valueOf(amount))
                .asOf(asOf)
                .kind(kind)
                .build();
    }
}
