package com.moneyminder.domain.sharing.share;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.tuple;

import com.moneyminder.DatabaseCleanup;
import com.moneyminder.domain.account.user.domain.event.UserEvent;
import com.moneyminder.domain.ledger.asset.application.port.in.AssetUseCase;
import com.moneyminder.domain.ledger.asset.application.port.in.dto.request.AssetServiceOwnerReq;
import com.moneyminder.domain.ledger.asset.domain.event.AssetEvent;
import com.moneyminder.domain.sharing.group.application.port.in.ShareGroupUseCase;
import com.moneyminder.domain.sharing.group.application.port.in.dto.request.ShareGroupServiceLeaveReq;
import com.moneyminder.domain.sharing.group.domain.event.ShareGroupEvent;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.transaction.support.TransactionTemplate;

@SpringBootTest
class AssetShareListenerTest {

    private static final Long JIMIN = 9411L;
    private static final Long MINSU = 9412L;

    @Autowired
    private AssetUseCase assetUseCase;

    @Autowired
    private ShareGroupUseCase shareGroupUseCase;

    @Autowired
    private ApplicationEventPublisher eventPublisher;

    @Autowired
    private TransactionTemplate transactionTemplate;

    @Autowired
    private ShareFixture fixture;

    @Autowired
    private DatabaseCleanup databaseCleanup;

    private Long home;
    private Long trip;

    @BeforeEach
    void setUp() {
        fixture.awaitEvents();
        databaseCleanup.execute();
        home = fixture.group(JIMIN, MINSU);
        trip = fixture.group(MINSU);
    }

    @DisplayName("자산을 지우면 커밋 뒤 그 자산이 걸린 모든 그룹에서 공유가 지워지고 다른 자산은 남는다.")
    @Test
    void whenAssetDeleted_thenItsSharesRemoved() {
        Long parking = fixture.asset(MINSU, "내 파킹통장", 1_240_000);
        Long savings = fixture.asset(MINSU, "청년도약계좌", 8_400_000);
        fixture.shareAsset(MINSU, parking, home);
        fixture.shareAsset(MINSU, parking, trip);
        fixture.shareAsset(MINSU, savings, home);

        assetUseCase.delete(AssetServiceOwnerReq.builder().assetId(parking).userId(MINSU).build());
        fixture.awaitEvents();

        assertThat(fixture.assetShares()).extracting(row -> row.get("asset_id")).containsExactly(savings);
    }

    @DisplayName("멤버가 나가면 그 그룹의 그 사람 자산 공유만 지워지고 다른 그룹 · 다른 사람 것은 남는다.")
    @Test
    void whenMemberLeft_thenOnlyTheirSharesInGroupRemoved() {
        Long minsuAsset = fixture.asset(MINSU, "민수 청약통장", 3_000_000);
        Long jiminAsset = fixture.asset(JIMIN, "지민 비상금", 500_000);
        fixture.shareAsset(MINSU, minsuAsset, home);
        fixture.shareAsset(MINSU, minsuAsset, trip);
        fixture.shareAsset(JIMIN, jiminAsset, home);

        shareGroupUseCase.leave(ShareGroupServiceLeaveReq.builder().groupId(home).userId(MINSU).build());
        fixture.awaitEvents();

        assertThat(fixture.assetShares()).extracting(row -> row.get("asset_id"), row -> row.get("group_id"))
                .containsExactly(tuple(minsuAsset, trip), tuple(jiminAsset, home));
    }

    @DisplayName("탈퇴하면 같은 트랜잭션에서 그 사람의 자산 공유가 모두 지워진다.")
    @Test
    void whenWithdrawn_thenAllTheirSharesRemoved() {
        Long minsuAsset = fixture.asset(MINSU, "민수 청약통장", 3_000_000);
        Long jiminAsset = fixture.asset(JIMIN, "지민 비상금", 500_000);
        fixture.shareAsset(MINSU, minsuAsset, home);
        fixture.shareAsset(MINSU, minsuAsset, trip);
        fixture.shareAsset(JIMIN, jiminAsset, home);

        transactionTemplate.executeWithoutResult(status -> eventPublisher.publishEvent(new UserEvent.Withdrawn(MINSU)));

        assertThat(fixture.assetShares()).extracting(row -> row.get("asset_id")).containsExactly(jiminAsset);
    }

    @DisplayName("같은 이벤트를 두 번 받아도 결과는 한 번 받은 것과 같다.")
    @Test
    void whenDeliveredTwice_thenSameResult() {
        Long minsuAsset = fixture.asset(MINSU, "민수 청약통장", 3_000_000);
        Long other = fixture.asset(MINSU, "민수 비상금", 100_000);
        fixture.shareAsset(MINSU, minsuAsset, home);
        fixture.shareAsset(MINSU, other, trip);

        두_번_발행(new AssetEvent.Deleted(minsuAsset, MINSU));

        assertThat(fixture.assetShares()).extracting(row -> row.get("asset_id")).containsExactly(other);

        두_번_발행(new ShareGroupEvent.MemberLeft(trip, MINSU));
        두_번_발행(new UserEvent.Withdrawn(MINSU));

        assertThat(fixture.assetShares()).isEmpty();
    }

    private void 두_번_발행(Object event) {
        for (int i = 0; i < 2; i++) {
            transactionTemplate.executeWithoutResult(status -> eventPublisher.publishEvent(event));
            fixture.awaitEvents();
        }
    }
}
