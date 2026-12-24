package com.moneyminder.domain.ledger.asset.domain;

import com.moneyminder.domain.ledger.asset.domain.type.AssetKind;
import com.moneyminder.global.exception.BaseException;
import com.moneyminder.global.exception.ResultCode;
import java.math.BigInteger;
import java.time.LocalDate;
import lombok.Builder;
import lombok.Getter;
import org.springframework.util.Assert;
import org.springframework.util.StringUtils;

@Getter
public class Asset {

    public static final int MAX_NAME_LENGTH = 20;

    private final Long id;
    private final Long userId;
    private final String clientKey;
    private String name;
    private BigInteger amount;
    private LocalDate asOf;
    private AssetKind kind;

    @Builder
    private Asset(Long id, Long userId, String name, BigInteger amount, LocalDate asOf, AssetKind kind,
            String clientKey) {
        Assert.notNull(userId, "userId must not be null");
        Assert.notNull(asOf, "asOf must not be null");
        Assert.notNull(kind, "kind must not be null");

        this.id = id;
        this.userId = userId;
        this.name = validateName(name);
        this.amount = validateAmount(amount);
        this.asOf = asOf;
        this.kind = kind;
        this.clientKey = StringUtils.hasText(clientKey) ? clientKey : null;
    }

    public static Asset create(Long userId, AssetChange change, String clientKey) {
        return Asset.builder()
                .userId(userId)
                .name(change.name())
                .amount(change.amount())
                .asOf(change.asOf())
                .kind(change.kind())
                .clientKey(clientKey)
                .build();
    }

    public void update(AssetChange change) {
        Assert.notNull(change.asOf(), "asOf must not be null");
        Assert.notNull(change.kind(), "kind must not be null");

        this.name = validateName(change.name());
        this.amount = validateAmount(change.amount());
        this.asOf = change.asOf();
        this.kind = change.kind();
    }

    public boolean isOwnedBy(Long userId) {
        return this.userId.equals(userId);
    }

    public void validateOwner(Long userId) {
        if (!isOwnedBy(userId)) {
            throw new BaseException(ResultCode.ASSET_FORBIDDEN);
        }
    }

    private static String validateName(String name) {
        if (name == null || name.isBlank() || name.length() > MAX_NAME_LENGTH) {
            throw new BaseException(ResultCode.INVALID_INPUT_VALUE);
        }

        return name;
    }

    private static BigInteger validateAmount(BigInteger amount) {
        if (amount == null || amount.signum() < 0) {
            throw new BaseException(ResultCode.ASSET_INVALID_AMOUNT);
        }

        return amount;
    }
}
