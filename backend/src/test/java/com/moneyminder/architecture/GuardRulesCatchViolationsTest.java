package com.moneyminder.architecture;

import static org.assertj.core.api.Assertions.assertThat;

import com.tngtech.archunit.core.domain.JavaClasses;
import com.tngtech.archunit.core.importer.ClassFileImporter;
import com.tngtech.archunit.lang.ArchRule;
import java.util.stream.Stream;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.Arguments;
import org.junit.jupiter.params.provider.MethodSource;

/**
 * 규칙이 아무것도 고르지 못하면 위반이 있어도 통과한다. 일부러 어긋나게 만든 guardcheck 클래스를 잡는지 본다.
 */
class GuardRulesCatchViolationsTest {

    private static final JavaClasses LEAKY = new ClassFileImporter()
            .importPackages("com.moneyminder.domain.guardcheck", "com.moneyminder.monitoring.guardcheck");

    @DisplayName("규칙마다 어긋난 클래스를 잡아낸다.")
    @ParameterizedTest(name = "{0}")
    @MethodSource("rules")
    void whenClassBreaksRule_thenCaught(String culprit, ArchRule rule) {
        assertThat(rule.evaluate(LEAKY).getFailureReport().getDetails())
                .anyMatch(detail -> detail.contains(culprit));
    }

    private static Stream<Arguments> rules() {
        return Stream.of(
                Arguments.of("LeakyQuery", LayerDependencyTest.들어오는_포트는_나가는_포트를_모른다),
                Arguments.of("LeakyListener", LayerDependencyTest.들어오는_어댑터는_저장소를_모른다),
                Arguments.of("LeakyModel", LayerDependencyTest.도메인은_바깥_기술을_모른다),
                Arguments.of("LeakyReq", LayerDependencyTest.요청은_업무_규칙을_판정하지_않는다),
                Arguments.of("LeakyService", LayerDependencyTest.응답은_팩터리로만_만든다),
                Arguments.of("LeakyService", LayerDependencyTest.조회는_읽기전용이다),
                Arguments.of("LeakyStore", LayerDependencyTest.전체_삭제는_포트에_없다),
                Arguments.of("LeakyRow", LayerDependencyTest.소프트_삭제_엔티티는_바뀐_칸만_쓴다),
                Arguments.of("LeakyRow", LayerDependencyTest.벌크_수정은_비우기_전에_내려쓴다),
                Arguments.of("LeakyRow", LayerDependencyTest.열거형은_이름으로_저장한다),
                Arguments.of("LeakyTokenService", LayerDependencyTest.애플리케이션은_전송과_저장_기술을_모른다),
                Arguments.of("LeakyController", LayerDependencyTest.들어오는_어댑터는_메일을_직접_보내지_않는다),
                Arguments.of("LeakyController", LayerDependencyTest.웹은_트랜잭션을_열지_않는다),
                Arguments.of("LeakyProperties", LayerDependencyTest.맥락_패키지에는_하위_도메인만_있다),
                Arguments.of("LeakyAlertService", LayerDependencyTest.모니터링은_이벤트로만_만난다),
                Arguments.of("LeakyMonitor", LayerDependencyTest.모니터링은_업무를_모른다));
    }
}
