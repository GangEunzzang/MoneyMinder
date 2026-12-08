package com.moneyminder.domain.account.auth.domain;

import com.moneyminder.domain.account.auth.domain.type.AccountLink;

public record AppleLogin(
        TokenInfo token,
        AccountLink link
) {
}
