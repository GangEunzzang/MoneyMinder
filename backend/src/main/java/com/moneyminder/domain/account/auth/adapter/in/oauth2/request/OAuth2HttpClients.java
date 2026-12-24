package com.moneyminder.domain.account.auth.adapter.in.oauth2.request;

import com.moneyminder.global.http.TimeoutRequestFactory;
import java.util.List;
import org.springframework.http.converter.FormHttpMessageConverter;
import org.springframework.security.oauth2.client.endpoint.DefaultAuthorizationCodeTokenResponseClient;
import org.springframework.security.oauth2.client.http.OAuth2ErrorResponseErrorHandler;
import org.springframework.security.oauth2.core.http.converter.OAuth2AccessTokenResponseHttpMessageConverter;
import org.springframework.web.client.RestTemplate;

/**
 * 기본 구현에는 시간 제한이 없어 제공자가 멈추면 요청 스레드가 함께 묶인다. 나머지는 기본 구현과 같다.
 */
public final class OAuth2HttpClients {

    private OAuth2HttpClients() {
    }

    public static RestTemplate userInfo() {
        return withTimeouts(new RestTemplate());
    }

    public static DefaultAuthorizationCodeTokenResponseClient token() {
        DefaultAuthorizationCodeTokenResponseClient client = new DefaultAuthorizationCodeTokenResponseClient();
        client.setRestOperations(withTimeouts(new RestTemplate(
                List.of(new FormHttpMessageConverter(), new OAuth2AccessTokenResponseHttpMessageConverter()))));

        return client;
    }

    private static RestTemplate withTimeouts(RestTemplate restTemplate) {
        restTemplate.setRequestFactory(TimeoutRequestFactory.create());
        restTemplate.setErrorHandler(new OAuth2ErrorResponseErrorHandler());

        return restTemplate;
    }
}
