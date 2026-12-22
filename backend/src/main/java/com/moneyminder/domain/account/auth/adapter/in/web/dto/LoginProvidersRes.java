package com.moneyminder.domain.account.auth.adapter.in.web.dto;

import com.moneyminder.domain.account.auth.domain.type.OAuthProvider;
import java.util.List;
import java.util.Locale;

public record LoginProvidersRes(
        List<String> providers
) {

    public static LoginProvidersRes from(List<OAuthProvider> providers) {
        return new LoginProvidersRes(providers.stream()
                .map(provider -> provider.name().toLowerCase(Locale.ROOT))
                .toList());
    }
}
