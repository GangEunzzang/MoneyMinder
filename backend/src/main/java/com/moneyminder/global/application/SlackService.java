package com.moneyminder.global.application;

import com.moneyminder.global.factory.SlackMessageFactory;
import com.moneyminder.global.monitoring.RepeatedFailure;
import jakarta.servlet.http.HttpServletRequest;
import net.gpedro.integrations.slack.SlackApi;
import net.gpedro.integrations.slack.SlackMessage;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.task.TaskExecutor;
import org.springframework.stereotype.Service;

@Service
public class SlackService {

    private final SlackApi slackApi;
    private final SlackMessageFactory slackMessageFactory;
    private final TaskExecutor taskExecutor;
    private final String webhookUrl;

    public SlackService(SlackApi slackApi, SlackMessageFactory slackMessageFactory,
            @Qualifier("slackTaskExecutor") TaskExecutor taskExecutor,
            @Value("${slack.webhook-url:}") String webhookUrl) {
        this.slackApi = slackApi;
        this.slackMessageFactory = slackMessageFactory;
        this.taskExecutor = taskExecutor;
        this.webhookUrl = webhookUrl;
    }

    public void send(HttpServletRequest request, Exception exception) {
        if (webhookUrl.isBlank()) {
            return;
        }

        SlackMessage slackMessage = slackMessageFactory.generateErrorMessage(request, exception);
        taskExecutor.execute(() -> slackApi.call(slackMessage));
    }

    public void send(RepeatedFailure failure) {
        if (webhookUrl.isBlank()) {
            return;
        }

        SlackMessage slackMessage = slackMessageFactory.generateRepeatedFailureMessage(failure);
        taskExecutor.execute(() -> slackApi.call(slackMessage));
    }

}
