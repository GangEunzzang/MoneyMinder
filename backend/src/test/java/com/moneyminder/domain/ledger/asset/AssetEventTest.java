package com.moneyminder.domain.ledger.asset;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.moneyminder.domain.ledger.asset.application.port.in.AssetUseCase;
import com.moneyminder.domain.ledger.asset.application.port.in.dto.request.AssetServiceCreateReq;
import com.moneyminder.domain.ledger.asset.application.port.in.dto.request.AssetServiceOwnerReq;
import com.moneyminder.domain.ledger.asset.domain.event.AssetEvent;
import com.moneyminder.domain.ledger.asset.domain.type.AssetKind;
import com.moneyminder.global.exception.BaseException;
import java.math.BigInteger;
import java.time.LocalDate;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.event.ApplicationEvents;
import org.springframework.test.context.event.RecordApplicationEvents;

@RecordApplicationEvents
@SpringBootTest
class AssetEventTest {

    private static final Long USER_ID = 711L;
    private static final Long OTHER_ID = 712L;

    @Autowired
    private AssetUseCase assetUseCase;

    @Autowired
    private ApplicationEvents events;

    @DisplayName("자산을 지우면 삭제 이벤트가 나간다.")
    @Test
    void whenDelete_thenDeleted() {
        Long assetId = 등록();

        assetUseCase.delete(AssetServiceOwnerReq.builder().assetId(assetId).userId(USER_ID).build());

        assertThat(events.stream(AssetEvent.Deleted.class))
                .containsExactly(new AssetEvent.Deleted(assetId, USER_ID));
    }

    @DisplayName("남의 자산을 지우려다 거부되면 이벤트를 내지 않는다.")
    @Test
    void whenDeleteOthers_thenNoEvent() {
        Long assetId = 등록();

        assertThatThrownBy(() -> assetUseCase.delete(AssetServiceOwnerReq.builder()
                .assetId(assetId).userId(OTHER_ID).build()))
                .isInstanceOf(BaseException.class);

        assertThat(events.stream(AssetEvent.Deleted.class)).isEmpty();
    }

    private Long 등록() {
        return assetUseCase.create(AssetServiceCreateReq.builder()
                .userId(USER_ID)
                .name("내 파킹통장")
                .amount(BigInteger.valueOf(1_000))
                .asOf(LocalDate.of(2026, 12, 1))
                .kind(AssetKind.BANK)
                .build()).assetId();
    }
}
