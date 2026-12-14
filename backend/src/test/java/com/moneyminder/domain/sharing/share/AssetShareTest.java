package com.moneyminder.domain.sharing.share;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.moneyminder.domain.sharing.share.domain.AssetShare;
import com.moneyminder.domain.sharing.share.domain.ShareableAsset;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

class AssetShareTest {

    @DisplayName("자산 공유는 자산과 주인을 그대로 담아 그룹 하나에 건다.")
    @Test
    void whenOf_thenAssetOwnerGroup() {
        AssetShare share = AssetShare.of(new ShareableAsset(10L, 1L), 3L);

        assertThat(share.getAssetId()).isEqualTo(10L);
        assertThat(share.getUserId()).isEqualTo(1L);
        assertThat(share.getGroupId()).isEqualTo(3L);
        assertThat(share.getId()).isNull();
    }

    @DisplayName("그룹이나 자산 없이는 만들 수 없다.")
    @Test
    void whenMissingIds_thenRejected() {
        assertThatThrownBy(() -> AssetShare.of(new ShareableAsset(10L, 1L), null))
                .isInstanceOf(IllegalArgumentException.class);
        assertThatThrownBy(() -> new ShareableAsset(null, 1L))
                .isInstanceOf(IllegalArgumentException.class);
    }
}
