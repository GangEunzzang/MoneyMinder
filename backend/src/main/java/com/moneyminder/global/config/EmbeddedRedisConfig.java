package com.moneyminder.global.config;

import java.io.File;
import java.io.IOException;
import java.net.ServerSocket;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.context.annotation.Profile;
import org.springframework.core.io.ClassPathResource;
import org.springframework.data.redis.connection.RedisConnectionFactory;
import org.springframework.data.redis.connection.RedisStandaloneConfiguration;
import org.springframework.data.redis.connection.lettuce.LettuceConnectionFactory;
import redis.embedded.RedisServer;

@Profile("!dev")
@Configuration
public class EmbeddedRedisConfig {

    @Bean(destroyMethod = "stop")
    public RedisServer embeddedRedisServer(@Value("${spring.data.redis.port:0}") int configuredPort) throws IOException {
        int port = configuredPort > 0 ? configuredPort : findAvailablePort();

        RedisServer redisServer;
        if (isArmArchitecture()) {
            redisServer = new RedisServer(getRedisServerExecutable(), port);
        } else {
            redisServer = RedisServer.builder()
                    .port(port)
                    .setting("maxmemory 128M")
                    .build();
        }

        redisServer.start();
        return redisServer;
    }

    @Bean
    public RedisConnectionFactory redisConnectionFactory(RedisServer embeddedRedisServer) {
        int port = embeddedRedisServer.ports().get(0);
        return new LettuceConnectionFactory(new RedisStandaloneConfiguration("localhost", port));
    }

    // Arm 아키텍처가 맞는지 확인하는 메서드
    private boolean isArmArchitecture() {
        return System.getProperty("os.arch").contains("aarch64");
    }

    private int findAvailablePort() throws IOException {
        try (ServerSocket socket = new ServerSocket(0)) {
            return socket.getLocalPort();
        }
    }

    private File getRedisServerExecutable() throws IOException {
        try {
            return new ClassPathResource("binary/redis/redis-server-linux-arm64-arc").getFile();
        } catch (Exception e) {
            throw new IOException("Redis Server Executable not found");
        }
    }
}
