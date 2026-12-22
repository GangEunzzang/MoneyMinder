package com.moneyminder.global.config;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.moneyminder.domain.account.auth.adapter.in.oauth2.handler.OAuth2FailureHandler;
import com.moneyminder.domain.account.auth.adapter.in.oauth2.handler.Oauth2SuccessHandler;
import com.moneyminder.domain.account.auth.adapter.in.oauth2.request.AppAuthorizationRequestResolver;
import com.moneyminder.domain.account.auth.adapter.in.oauth2.request.OAuth2LoginContext;
import com.moneyminder.domain.account.auth.adapter.in.oauth2.request.RedisAuthorizationRequestRepository;
import com.moneyminder.domain.account.auth.adapter.in.oauth2.service.PrincipalOAuth2UserService;
import com.moneyminder.domain.account.auth.adapter.in.web.filter.CustomOAuth2RedirectFilter;
import com.moneyminder.domain.account.auth.adapter.in.web.filter.JwtAuthenticationFilter;
import com.moneyminder.domain.account.auth.application.port.in.TokenUseCase;
import com.moneyminder.domain.account.auth.properties.OAuth2Properties;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.security.config.Customizer;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configuration.EnableWebSecurity;
import org.springframework.security.config.annotation.web.configuration.WebSecurityCustomizer;
import org.springframework.security.config.annotation.web.configurers.AbstractHttpConfigurer;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.oauth2.client.web.OAuth2AuthorizationRequestRedirectFilter;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.UsernamePasswordAuthenticationFilter;
import org.springframework.web.servlet.HandlerExceptionResolver;

@Configuration
@RequiredArgsConstructor
@EnableWebSecurity(debug = false)
public class SecurityConfig {

    private final PrincipalOAuth2UserService oAuth2UserService;
    private final Oauth2SuccessHandler oauth2SuccessHandler;
    private final OAuth2FailureHandler oauth2FailureHandler;
    private final AppAuthorizationRequestResolver authorizationRequestResolver;
    private final RedisAuthorizationRequestRepository authorizationRequestRepository;
    private final TokenUseCase tokenUseCase;
    private final OAuth2Properties oAuth2Properties;
    private final ObjectMapper objectMapper;

    @Qualifier("handlerExceptionResolver")
    private final HandlerExceptionResolver handlerExceptionResolver;

    @Bean
    public SecurityFilterChain filterChain(HttpSecurity http) throws Exception {
        http
                .authorizeHttpRequests(auth ->
                        auth.requestMatchers(
                                        "/login/**",
                                        "/health/**",
                                        "/actuator/health",
                                        "/api/v1/auth/reissue",
                                        "/api/v1/auth/exchange",
                                        "/api/v1/auth/apple",
                                        "/api/v1/auth/providers",
                                        "/api/v1/users/signup",
                                        "/api/v1/users/login",
                                        "/api/v1/app-versions/check"
                                )
                                .permitAll()
                                .anyRequest().authenticated())
                .csrf(AbstractHttpConfigurer::disable)
                .cors(Customizer.withDefaults())
                .httpBasic(AbstractHttpConfigurer::disable)
                .sessionManagement(session -> session.sessionCreationPolicy(SessionCreationPolicy.STATELESS))

                .oauth2Login(oauth2 -> oauth2
                        .userInfoEndpoint(userInfo -> userInfo.userService(oAuth2UserService))
                        .successHandler(oauth2SuccessHandler)
                        .failureHandler(oauth2FailureHandler)
                        .authorizationEndpoint(authorization -> authorization
                                .baseUri(OAuth2LoginContext.AUTHORIZATION_BASE_URI)
                                .authorizationRequestResolver(authorizationRequestResolver)
                                .authorizationRequestRepository(authorizationRequestRepository))
                        .redirectionEndpoint(redirection -> redirection.baseUri("/login/oauth2/code/{registrationId}"))
                )

                .addFilterBefore(new CustomOAuth2RedirectFilter(oAuth2Properties, objectMapper), OAuth2AuthorizationRequestRedirectFilter.class)
                .addFilterBefore(new JwtAuthenticationFilter(tokenUseCase, handlerExceptionResolver),
                        UsernamePasswordAuthenticationFilter.class);

        return http.build();
    }


    @Bean
    public WebSecurityCustomizer webSecurityCustomizer() {
        return web -> web.ignoring().requestMatchers(
                "/h2-console/**",
                "/v3/api-docs/**",
                "/swagger-ui*/**",
                "/favicon.ico",
                "/css/**",
                "/js/**",
                "/img/**",
                "/lib/**",
                "/error"
        );
    }

}
