package com.moneyminder.domain.account.auth.adapter.in.web.filter;

import com.moneyminder.domain.account.auth.application.port.in.TokenUseCase;
import com.moneyminder.domain.account.auth.domain.AuthenticatedUser;
import com.moneyminder.global.exception.BaseException;
import com.moneyminder.global.exception.ResultCode;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.util.List;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpHeaders;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.filter.OncePerRequestFilter;
import org.springframework.web.servlet.HandlerExceptionResolver;

@RequiredArgsConstructor
public class JwtAuthenticationFilter extends OncePerRequestFilter {

    private static final String BEARER_PREFIX = "Bearer ";

    private final TokenUseCase tokenUseCase;

    /**
     * 필터는 DispatcherServlet 앞이라 여기서 던진 예외는 @RestControllerAdvice 를 거치지 않고
     * 컨테이너로 올라가 500 이 된다. 리졸버를 직접 불러 응답 규격을 맞춘다.
     */
    private final HandlerExceptionResolver handlerExceptionResolver;

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain filterChain)
            throws ServletException, IOException {

        try {
            SecurityContextHolder.getContext()
                    .setAuthentication(authenticationOf(tokenUseCase.authenticate(accessTokenOf(request))));
        } catch (BaseException e) {
            SecurityContextHolder.clearContext();
            handlerExceptionResolver.resolveException(request, response, null, e);

            return;
        }

        filterChain.doFilter(request, response);
    }

    private String accessTokenOf(HttpServletRequest request) {
        String header = request.getHeader(HttpHeaders.AUTHORIZATION);
        if (header == null || !header.startsWith(BEARER_PREFIX)) {
            throw new BaseException(ResultCode.JWT_NOT_FOUND);
        }

        return header.substring(BEARER_PREFIX.length());
    }

    private Authentication authenticationOf(AuthenticatedUser user) {
        return new UsernamePasswordAuthenticationToken(
                user.userId(), null, List.of(new SimpleGrantedAuthority(user.role())));
    }

    @Override
    protected boolean shouldNotFilter(HttpServletRequest request) {
        return PublicEndpoints.MATCHER.matches(request);
    }
}
