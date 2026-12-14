package com.moneyminder.domain.sharing.share;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.moneyminder.DatabaseCleanup;
import com.moneyminder.domain.sharing.share.application.port.in.AssetShareQuery;
import com.moneyminder.domain.sharing.share.application.port.in.AssetShareUseCase;
import com.moneyminder.domain.sharing.share.application.port.in.dto.request.AssetShareServiceAssetReq;
import com.moneyminder.domain.sharing.share.application.port.in.dto.request.AssetShareServiceGroupAssetsReq;
import com.moneyminder.domain.sharing.share.application.port.in.dto.request.AssetShareServiceGroupReq;
import com.moneyminder.domain.sharing.share.application.port.in.dto.response.AssetShareStateRes;
import com.moneyminder.domain.sharing.share.application.port.in.dto.response.MyAssetShareRes;
import com.moneyminder.domain.sharing.share.application.port.in.dto.response.SharedAssetRes;
import com.moneyminder.global.exception.ResultCode;
import java.util.List;
import java.util.Set;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;

@SpringBootTest
class AssetShareServiceTest {

    private static final Long JIMIN = 9401L;
    private static final Long MINSU = 9402L;
    private static final Long STRANGER = 9403L;

    @Autowired
    private AssetShareUseCase assetShareUseCase;

    @Autowired
    private AssetShareQuery assetShareQuery;

    @Autowired
    private ShareFixture fixture;

    @Autowired
    private JdbcTemplate jdbcTemplate;

    @Autowired
    private DatabaseCleanup databaseCleanup;

    private Long home;
    private Long trip;
    private Long parking;

    @BeforeEach
    void setUp() {
        fixture.awaitEvents();
        databaseCleanup.execute();
        home = fixture.group(JIMIN, MINSU);
        trip = fixture.group(JIMIN);
        parking = fixture.asset(JIMIN, "내 파킹통장", 1_240_000);
    }

    @DisplayName("같은 그룹에 두 번 켜도 행은 하나이고, 여러 그룹에 따로 걸 수 있다.")
    @Test
    void whenShareTwiceAndToTwoGroups_thenOneRowPerGroup() {
        AssetShareStateRes first = assetShareUseCase.share(request(JIMIN, parking, home));
        assetShareUseCase.share(request(JIMIN, parking, home));
        assetShareUseCase.share(request(JIMIN, parking, trip));

        assertThat(first.shared()).isTrue();
        assertThat(first.groupName()).isEqualTo("그룹" + JIMIN);
        assertThat(fixture.assetShares()).extracting(row -> row.get("group_id")).containsExactly(home, trip);
    }

    @DisplayName("공유 상태는 내 그룹마다 켜짐 · 꺼짐으로 나오고, 끈 그룹은 꺼짐이 된다.")
    @Test
    void whenGetShares_thenEveryMyGroupWithState() {
        assetShareUseCase.share(request(JIMIN, parking, home));
        assetShareUseCase.share(request(JIMIN, parking, trip));
        assetShareUseCase.unshare(request(JIMIN, parking, trip));
        assetShareUseCase.unshare(request(JIMIN, parking, trip));

        List<AssetShareStateRes> states = assetShareQuery.getShares(AssetShareServiceAssetReq.builder()
                .assetId(parking).userId(JIMIN).build());

        assertThat(states).extracting(AssetShareStateRes::groupId).containsExactly(home, trip);
        assertThat(states).extracting(AssetShareStateRes::shared).containsExactly(true, false);
    }

    @DisplayName("남의 자산은 공유 · 끄기 · 상태 보기를 할 수 없고, 멤버가 아닌 그룹에는 걸 수 없다.")
    @Test
    void whenNotOwnerOrNotMember_thenRejected() {
        Long strangerGroup = fixture.group(STRANGER);

        assertThatThrownBy(() -> assetShareUseCase.share(request(MINSU, parking, home)))
                .extracting("resultCode").isEqualTo(ResultCode.ASSET_FORBIDDEN);
        assertThatThrownBy(() -> assetShareUseCase.unshare(request(MINSU, parking, home)))
                .extracting("resultCode").isEqualTo(ResultCode.ASSET_FORBIDDEN);
        assertThatThrownBy(() -> assetShareQuery.getShares(AssetShareServiceAssetReq.builder()
                .assetId(parking).userId(MINSU).build()))
                .extracting("resultCode").isEqualTo(ResultCode.ASSET_FORBIDDEN);
        assertThatThrownBy(() -> assetShareUseCase.share(request(JIMIN, parking, strangerGroup)))
                .extracting("resultCode").isEqualTo(ResultCode.SHARE_GROUP_NOT_FOUND);
        assertThatThrownBy(() -> assetShareUseCase.share(request(JIMIN, parking + 100, home)))
                .extracting("resultCode").isEqualTo(ResultCode.ASSET_NOT_FOUND);
        assertThat(fixture.assetShares()).isEmpty();
    }

    @DisplayName("내 자산 공유 목록은 자산마다 지금 들어 있는 그룹만 준다.")
    @Test
    void whenMyShares_thenOnlyCurrentGroups() {
        Long savings = fixture.asset(JIMIN, "청년도약계좌", 8_400_000);
        fixture.asset(JIMIN, "비상금", 500_000);
        assetShareUseCase.share(request(JIMIN, parking, home));
        assetShareUseCase.share(request(JIMIN, parking, trip));
        assetShareUseCase.share(request(JIMIN, savings, trip));
        jdbcTemplate.update("delete from share_group_member where group_id = ? and user_id = ?", trip, JIMIN);

        List<MyAssetShareRes> mine = assetShareQuery.getMyShares(JIMIN);

        assertThat(mine).containsExactly(new MyAssetShareRes(parking, List.of(home)));
        assertThat(assetShareQuery.getMyShares(MINSU)).isEmpty();
    }

    @DisplayName("그룹 자산은 넘겨받은 멤버의 것만 이름 · 금액 · 기준일 · 종류와 주인으로 준다.")
    @Test
    void whenGroupAssets_thenOnlyGivenMembers() {
        Long minsuAsset = fixture.asset(MINSU, "민수 청약통장", 3_000_000);
        assetShareUseCase.share(request(JIMIN, parking, home));
        assetShareUseCase.share(request(MINSU, minsuAsset, home));

        List<SharedAssetRes> all = assetShareQuery.getGroupAssets(groupAssets(home, Set.of(JIMIN, MINSU)));
        List<SharedAssetRes> withoutMinsu = assetShareQuery.getGroupAssets(groupAssets(home, Set.of(JIMIN)));

        assertThat(all).extracting(SharedAssetRes::assetId).containsExactlyInAnyOrder(parking, minsuAsset);
        assertThat(all).filteredOn(asset -> asset.assetId().equals(parking)).singleElement()
                .satisfies(asset -> {
                    assertThat(asset.ownerUserId()).isEqualTo(JIMIN);
                    assertThat(asset.name()).isEqualTo("내 파킹통장");
                    assertThat(asset.kind()).isEqualTo("BANK");
                });
        assertThat(withoutMinsu).extracting(SharedAssetRes::assetId).containsExactly(parking);
        assertThat(assetShareQuery.getGroupAssets(groupAssets(trip, Set.of(JIMIN)))).isEmpty();
    }

    private static AssetShareServiceGroupReq request(Long userId, Long assetId, Long groupId) {
        return AssetShareServiceGroupReq.builder().assetId(assetId).userId(userId).groupId(groupId).build();
    }

    private static AssetShareServiceGroupAssetsReq groupAssets(Long groupId, Set<Long> memberIds) {
        return AssetShareServiceGroupAssetsReq.builder().groupId(groupId).memberIds(memberIds).build();
    }
}
