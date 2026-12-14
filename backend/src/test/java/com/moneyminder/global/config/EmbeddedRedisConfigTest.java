package com.moneyminder.global.config;

import static org.assertj.core.api.Assertions.assertThat;
import static org.junit.jupiter.api.Assertions.assertTimeoutPreemptively;

import java.io.IOException;
import java.net.ServerSocket;
import java.time.Duration;
import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Nested;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.data.redis.connection.RedisConnection;
import org.springframework.data.redis.connection.RedisConnectionFactory;
import org.springframework.data.redis.connection.lettuce.LettuceConnectionFactory;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import redis.embedded.RedisServer;

class EmbeddedRedisConfigTest {

    private static final int DEFAULT_REDIS_PORT = 6379;

    @Nested
    @SpringBootTest
    class WhenDefaultPortIsTaken {

        private static ServerSocket occupiedDefaultPort;

        @Autowired
        private RedisServer embeddedRedisServer;

        @Autowired
        private RedisConnectionFactory redisConnectionFactory;

        @Autowired
        private StringRedisTemplate redisTemplate;

        // 컨텍스트가 뜨기 전에 6379 를 잡아 둔다
        @DynamicPropertySource
        static void occupyDefaultPort(DynamicPropertyRegistry registry) {
            try {
                occupiedDefaultPort = new ServerSocket(DEFAULT_REDIS_PORT);
            } catch (IOException alreadyTaken) {
                occupiedDefaultPort = null;
            }
        }

        @AfterAll
        static void release() throws IOException {
            if (occupiedDefaultPort != null) {
                occupiedDefaultPort.close();
            }
        }

        @DisplayName("6379 가 이미 쓰여도 앱은 자기가 띄운 내장 Redis 에 붙는다.")
        @Test
        void connectsToStartedEmbeddedRedis() {
            int connectedPort = ((LettuceConnectionFactory) redisConnectionFactory).getPort();

            assertThat(connectedPort).isNotEqualTo(DEFAULT_REDIS_PORT);
            assertThat(connectedPort).isEqualTo(embeddedRedisServer.ports().get(0));
            assertTimeoutPreemptively(Duration.ofSeconds(10),
                    () -> assertThat(redisTemplate.execute(RedisConnection::ping)).isEqualTo("PONG"));
        }
    }

    @Nested
    @SpringBootTest
    class WhenPortIsSetExplicitly {

        private static int explicitPort;

        @Autowired
        private RedisServer embeddedRedisServer;

        @Autowired
        private RedisConnectionFactory redisConnectionFactory;

        @DynamicPropertySource
        static void setPort(DynamicPropertyRegistry registry) throws IOException {
            try (ServerSocket socket = new ServerSocket(0)) {
                explicitPort = socket.getLocalPort();
            }
            registry.add("spring.data.redis.port", () -> explicitPort);
        }

        @DisplayName("spring.data.redis.port 를 주면 내장 Redis 와 연결 모두 그 포트를 쓴다.")
        @Test
        void usesExplicitPort() {
            assertThat(embeddedRedisServer.ports()).containsExactly(explicitPort);
            assertThat(((LettuceConnectionFactory) redisConnectionFactory).getPort()).isEqualTo(explicitPort);
        }
    }
}
