package com.moneyminder.domain.account.auth.application.service;

import com.moneyminder.domain.account.auth.application.port.in.LoginProviderQuery;
import com.moneyminder.domain.account.auth.application.port.out.LoginProviderRepository;
import com.moneyminder.domain.account.auth.domain.type.OAuthProvider;
import java.util.List;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@RequiredArgsConstructor
@Service
public class LoginProviderService implements LoginProviderQuery {

    private final LoginProviderRepository loginProviderRepository;

    @Transactional(readOnly = true)
    @Override
    public List<OAuthProvider> findOpen() {
        return loginProviderRepository.findOpen();
    }
}
