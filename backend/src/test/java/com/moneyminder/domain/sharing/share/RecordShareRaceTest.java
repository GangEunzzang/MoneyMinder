package com.moneyminder.domain.sharing.share;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.moneyminder.domain.sharing.share.adapter.in.web.RecordShareController;
import com.moneyminder.domain.sharing.share.adapter.in.web.dto.RecordShareReq;
import com.moneyminder.domain.sharing.share.application.port.in.RecordShareQuery;
import com.moneyminder.domain.sharing.share.application.port.in.RecordShareUseCase;
import com.moneyminder.domain.sharing.share.application.port.in.dto.response.RecordShareRes;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.dao.DataIntegrityViolationException;

class RecordShareRaceTest {

    private static final DataIntegrityViolationException RULE_WAS_FIRST = new DataIntegrityViolationException("duplicate");

    private final RecordShareUseCase useCase = mock(RecordShareUseCase.class);
    private final RecordShareController controller = new RecordShareController(useCase, mock(RecordShareQuery.class));

    @DisplayName("자동 공유와 같은 순간에 끄면 한 번 더 해서 끈다.")
    @Test
    void whenOptOutRacesWithRule_thenRetriesOnce() {
        doThrow(RULE_WAS_FIRST).doNothing().when(useCase).optOut(any());

        controller.optOut(1L, 2L);

        verify(useCase, times(2)).optOut(any());
    }

    @DisplayName("자동 공유와 같은 순간에 다른 그룹을 고르면 한 번 더 해서 고른 그룹으로 옮긴다.")
    @Test
    void whenShareRacesWithRule_thenRetriesOnce() {
        RecordShareRes shared = RecordShareRes.notShared(2L);
        when(useCase.share(any())).thenThrow(RULE_WAS_FIRST).thenReturn(shared);

        assertThat(controller.share(1L, 2L, new RecordShareReq(3L)).getData()).isEqualTo(shared);
    }

    @DisplayName("다시 해도 안 되면 그대로 실패한다.")
    @Test
    void whenStillFailing_thenThrows() {
        doThrow(RULE_WAS_FIRST).when(useCase).optOut(any());

        assertThatThrownBy(() -> controller.optOut(1L, 2L)).isSameAs(RULE_WAS_FIRST);
        verify(useCase, times(2)).optOut(any());
    }
}
