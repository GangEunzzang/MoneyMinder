package com.moneyminder.global;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;

import com.moneyminder.global.application.SlackService;
import com.moneyminder.global.factory.SlackMessageFactory;
import net.gpedro.integrations.slack.SlackApi;
import net.gpedro.integrations.slack.SlackMessage;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.core.task.SyncTaskExecutor;
import org.springframework.mock.web.MockHttpServletRequest;

class SlackServiceTest {

    private final SlackApi slackApi = mock(SlackApi.class);

    @DisplayName("웹훅 주소가 없으면 알림을 보내려 하지 않는다.")
    @Test
    void whenWebhookUnset_thenSendsNothing() {
        new SlackService(slackApi, new SlackMessageFactory(), new SyncTaskExecutor(), "")
                .send(new MockHttpServletRequest(), new IllegalStateException("boom"));

        verifyNoInteractions(slackApi);
    }

    @DisplayName("웹훅 주소가 있으면 알림을 보낸다.")
    @Test
    void whenWebhookSet_thenSends() {
        new SlackService(slackApi, new SlackMessageFactory(), new SyncTaskExecutor(), "https://hooks.example/x")
                .send(new MockHttpServletRequest(), new IllegalStateException("boom"));

        verify(slackApi).call(any(SlackMessage.class));
    }
}
