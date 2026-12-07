package com.moneyminder.domain.account.auth.adapter.in.oauth2.request;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.time.Duration;
import java.util.List;
import java.util.Map;
import java.util.Set;
import lombok.RequiredArgsConstructor;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.data.redis.core.script.DefaultRedisScript;
import org.springframework.data.redis.core.script.RedisScript;
import org.springframework.security.oauth2.client.web.AuthorizationRequestRepository;
import org.springframework.security.oauth2.core.endpoint.OAuth2AuthorizationRequest;
import org.springframework.security.oauth2.core.endpoint.OAuth2ParameterNames;
import org.springframework.stereotype.Component;

/**
 * 시작과 콜백이 다른 인스턴스에 떨어져도(블루·그린 전환) 이어지도록 인가 요청을 state 로 Redis 에 둔다.
 */
@RequiredArgsConstructor
@Component
public class RedisAuthorizationRequestRepository implements AuthorizationRequestRepository<OAuth2AuthorizationRequest> {

    private static final String KEY_PREFIX = "OAuth2AuthorizationRequest:";
    private static final Duration TIME_TO_LIVE = Duration.ofMinutes(10);
    private static final ObjectMapper OBJECT_MAPPER = new ObjectMapper();

    private static final RedisScript<String> TAKE = new DefaultRedisScript<>(
            "local v = redis.call('GET', KEYS[1]) if v then redis.call('DEL', KEYS[1]) end return v", String.class);

    private final StringRedisTemplate stringRedisTemplate;

    @Override
    public OAuth2AuthorizationRequest loadAuthorizationRequest(HttpServletRequest request) {
        String state = request.getParameter(OAuth2ParameterNames.STATE);
        if (state == null) {
            return null;
        }

        return read(stringRedisTemplate.opsForValue().get(KEY_PREFIX + state));
    }

    @Override
    public void saveAuthorizationRequest(OAuth2AuthorizationRequest authorizationRequest, HttpServletRequest request,
            HttpServletResponse response) {
        if (authorizationRequest == null) {
            removeAuthorizationRequest(request, response);
            return;
        }

        stringRedisTemplate.opsForValue()
                .set(KEY_PREFIX + authorizationRequest.getState(), write(authorizationRequest), TIME_TO_LIVE);
    }

    @Override
    public OAuth2AuthorizationRequest removeAuthorizationRequest(HttpServletRequest request,
            HttpServletResponse response) {
        String state = request.getParameter(OAuth2ParameterNames.STATE);
        if (state == null) {
            return null;
        }

        OAuth2AuthorizationRequest authorizationRequest =
                read(stringRedisTemplate.execute(TAKE, List.of(KEY_PREFIX + state)));
        if (authorizationRequest != null) {
            OAuth2LoginContext.stash(request, authorizationRequest);
        }

        return authorizationRequest;
    }

    private String write(OAuth2AuthorizationRequest authorizationRequest) {
        try {
            return OBJECT_MAPPER.writeValueAsString(StoredRequest.from(authorizationRequest));
        } catch (JsonProcessingException e) {
            throw new IllegalStateException(e);
        }
    }

    private OAuth2AuthorizationRequest read(String value) {
        if (value == null) {
            return null;
        }

        try {
            return OBJECT_MAPPER.readValue(value, StoredRequest.class).toRequest();
        } catch (JsonProcessingException e) {
            return null;
        }
    }

    record StoredRequest(
            String authorizationUri,
            String clientId,
            String redirectUri,
            Set<String> scopes,
            String state,
            Map<String, Object> additionalParameters,
            Map<String, Object> attributes,
            String authorizationRequestUri
    ) {

        static StoredRequest from(OAuth2AuthorizationRequest request) {
            return new StoredRequest(request.getAuthorizationUri(), request.getClientId(), request.getRedirectUri(),
                    request.getScopes(), request.getState(), request.getAdditionalParameters(),
                    request.getAttributes(), request.getAuthorizationRequestUri());
        }

        OAuth2AuthorizationRequest toRequest() {
            return OAuth2AuthorizationRequest.authorizationCode()
                    .authorizationUri(authorizationUri)
                    .clientId(clientId)
                    .redirectUri(redirectUri)
                    .scopes(scopes)
                    .state(state)
                    .additionalParameters(additionalParameters)
                    .attributes(attributes)
                    .authorizationRequestUri(authorizationRequestUri)
                    .build();
        }
    }
}
