package com.moneyminder.architecture;

import static com.moneyminder.architecture.ArchConditions.beInLowerCasePackage;
import static com.moneyminder.architecture.ArchConditions.beReadOnlyTransactional;
import static com.moneyminder.architecture.ArchConditions.beStoredByName;
import static com.moneyminder.architecture.ArchConditions.flushBeforeClear;
import static com.moneyminder.architecture.ArchConditions.meetOtherDomainsOnlyThroughPorts;
import static com.moneyminder.architecture.ArchConditions.sitInsideASubDomain;
import static com.tngtech.archunit.base.DescribedPredicate.not;
import static com.tngtech.archunit.core.domain.JavaAccess.Predicates.target;
import static com.tngtech.archunit.core.domain.JavaClass.Predicates.resideInAPackage;
import static com.tngtech.archunit.core.domain.JavaClass.Predicates.simpleNameEndingWith;
import static com.tngtech.archunit.core.domain.properties.HasName.Predicates.name;
import static com.tngtech.archunit.core.domain.properties.HasOwner.Predicates.With.owner;
import static com.tngtech.archunit.lang.syntax.ArchRuleDefinition.classes;
import static com.tngtech.archunit.lang.syntax.ArchRuleDefinition.fields;
import static com.tngtech.archunit.lang.syntax.ArchRuleDefinition.methods;
import static com.tngtech.archunit.lang.syntax.ArchRuleDefinition.noClasses;
import static com.tngtech.archunit.lang.syntax.ArchRuleDefinition.noMethods;

import com.tngtech.archunit.core.importer.ImportOption;
import com.tngtech.archunit.junit.AnalyzeClasses;
import com.tngtech.archunit.junit.ArchTest;
import com.tngtech.archunit.lang.ArchRule;
import jakarta.persistence.Enumerated;
import org.hibernate.annotations.DynamicUpdate;
import org.hibernate.annotations.SQLDelete;
import org.springframework.data.jpa.repository.Modifying;

/**
 * 위반을 얼려 두지 않는다. 얼린 규칙은 문구만 바꿔도 지금 있는 위반을 새 기준으로 삼아 조용히 통과시킨다.
 */
@AnalyzeClasses(packages = "com.moneyminder", importOptions = ImportOption.DoNotIncludeTests.class)
class LayerDependencyTest {

    private static final String[] DOMAIN = SubDomains.layer("domain..");
    private static final String[] APPLICATION = SubDomains.layer("application..");
    private static final String[] SERVICE = SubDomains.layer("application.service..");
    private static final String[] PORT_IN = SubDomains.layer("application.port.in..");
    private static final String[] PORT_OUT = SubDomains.layer("application.port.out..");
    private static final String[] PRESENTATION = SubDomains.layer("adapter.in..");
    private static final String[] INFRASTRUCTURE = SubDomains.layer("adapter.out..");
    private static final String[] OUTSIDE_APPLICATION = SubDomains.layer("adapter..");
    private static final String[] REQUEST_HANDLING =
            SubDomains.layer("adapter.in.web..", "adapter.in.oauth2..", "adapter.in.security..");
    private static final String[] APPLICATION_AND_PRESENTATION =
            SubDomains.layer("application..", "adapter.in..");

    @ArchTest
    static final ArchRule 도메인은_인프라를_모른다 = noClasses().that().resideInAnyPackage(DOMAIN)
                    .should().dependOnClassesThat().resideInAnyPackage(INFRASTRUCTURE)
                    .as("domain 계층은 infrastructure 를 import 하지 않는다")
                    .because("의존은 안쪽으로만 흐른다 — 저장소를 바꿔도 도메인은 그대로여야 한다");

    @ArchTest
    static final ArchRule 도메인은_서비스를_모른다 = noClasses().that().resideInAnyPackage(DOMAIN)
                    .should().dependOnClassesThat().resideInAnyPackage(APPLICATION_AND_PRESENTATION)
                    .as("domain 계층은 application·presentation 을 import 하지 않는다")
                    .because("조회 결과를 DTO 로 바로 받으려다 계층이 뒤집혔다");

    @ArchTest
    static final ArchRule 인프라는_화면을_모른다 = noClasses().that().resideInAnyPackage(INFRASTRUCTURE)
                    .should().dependOnClassesThat().resideInAnyPackage(PRESENTATION)
                    .as("infrastructure 는 presentation 을 import 하지 않는다");

    @ArchTest
    static final ArchRule 애플리케이션은_어댑터를_모른다 = noClasses().that().resideInAnyPackage(APPLICATION)
                    .should().dependOnClassesThat().resideInAnyPackage(OUTSIDE_APPLICATION)
                    .as("application 은 adapter 를 import 하지 않는다")
                    .because("바깥은 포트를 구현하거나 호출할 뿐, 안쪽이 바깥을 알면 교체할 수 없다");

    @ArchTest
    static final ArchRule 웹은_들어오는_포트만_부른다 = noClasses().that().resideInAnyPackage(PRESENTATION)
                    .should().dependOnClassesThat().resideInAnyPackage(SERVICE)
                    .orShould().dependOnClassesThat(
                            com.tngtech.archunit.core.domain.JavaClass.Predicates.resideInAnyPackage(APPLICATION)
                                    .and(com.tngtech.archunit.core.domain.properties.HasName.Predicates
                                            .nameMatching(".*Service")))
                    .as("Controller 는 Service 구현이 아니라 UseCase·Query 포트를 부른다");

    @ArchTest
    static final ArchRule 도메인끼리는_포트로만_만난다 = classes().that().resideInAPackage("com.moneyminder.domain..")
                    .should(meetOtherDomainsOnlyThroughPorts())
                    .because("다른 도메인은 adapter.out 에서 상대의 application.port.in 으로만 부른다");

    @ArchTest
    static final ArchRule 가계부는_공유를_모른다 =
            noClasses().that().resideInAPackage("com.moneyminder.domain.ledger..")
                    .should().dependOnClassesThat().resideInAPackage("com.moneyminder.domain.sharing..")
                    .because("공유는 가계부 이벤트를 듣고 따라간다. 가계부가 공유를 부르면 의존이 거꾸로 돈다");

    @ArchTest
    static final ArchRule 회원은_다른_맥락을_모른다 =
            noClasses().that().resideInAPackage("com.moneyminder.domain.account..")
                    .should().dependOnClassesThat(resideInAPackage("com.moneyminder.domain..")
                            .and(not(resideInAPackage("com.moneyminder.domain.account.."))))
                    .because("탈퇴는 UserEvent.Withdrawn 을 내고 각 맥락이 듣는다. 회원이 다른 맥락을 부르면 의존이 거꾸로 돈다");

    @ArchTest
    static final ArchRule 공유_하위_도메인은_그룹_홈을_모른다 =
            noClasses().that().resideInAnyPackage("com.moneyminder.domain.sharing.group..",
                            "com.moneyminder.domain.sharing.share..", "com.moneyminder.domain.sharing.budget..")
                    .should().dependOnClassesThat().resideInAPackage("com.moneyminder.domain.sharing.home..")
                    .because("홈은 다른 하위 도메인을 모아 읽기만 한다. 거꾸로 부르면 빈 순환이 생긴다");

    @ArchTest
    static final ArchRule 맥락_패키지에는_하위_도메인만_있다 =
            classes().that().resideInAPackage("com.moneyminder.domain..")
                    .should(sitInsideASubDomain())
                    .because("맥락은 하위 도메인을 묶는 이름일 뿐, 맥락 바로 아래에 클래스나 계층을 두지 않는다");

    @ArchTest
    static final ArchRule 패키지는_소문자다 = classes().that().resideInAPackage("com.moneyminder..")
                    .should(beInLowerCasePackage());

    @ArchTest
    static final ArchRule 리포지토리_구현은_인프라에_있다 = classes().that().haveSimpleNameEndingWith("RepositoryImpl")
                    .or().haveSimpleNameEndingWith("JpaRepository")
                    .should().resideInAnyPackage(INFRASTRUCTURE)
                    .as("Repository 구현체는 infrastructure 아래 둔다");

    @ArchTest
    static final ArchRule 조회는_읽기전용이다 = methods().that().areDeclaredInClassesThat().haveSimpleNameEndingWith("Service")
                    .and().arePublic()
                    .and().haveNameMatching("(get|find|is|has|count|exists)[A-Z].*")
                    .should(beReadOnlyTransactional())
                    .because("쓰기 트랜잭션으로 조회가 돌면 flush·dirty check 비용을 그대로 문다");

    @ArchTest
    static final ArchRule 들어오는_포트는_나가는_포트를_모른다 =
            noClasses().that().resideInAnyPackage(PORT_IN)
                    .should().dependOnClassesThat().resideInAnyPackage(PORT_OUT)
                    .because("나가는 포트의 모델이 응답에 실리면 저장소를 바꿀 때 부르는 쪽까지 바뀐다. 모델은 domain 에 둔다");

    @ArchTest
    static final ArchRule 들어오는_어댑터는_저장소를_모른다 =
            noClasses().that().resideInAnyPackage(PRESENTATION)
                    .should().dependOnClassesThat().resideInAnyPackage(PORT_OUT)
                    .orShould().dependOnClassesThat().resideInAnyPackage(INFRASTRUCTURE)
                    .orShould().dependOnClassesThat().resideInAnyPackage("org.springframework.dao..", "jakarta.persistence..")
                    .because("고유키 충돌 같은 저장소 사정은 adapter.out 에서 끝낸다");

    @ArchTest
    static final ArchRule 도메인은_바깥_기술을_모른다 =
            noClasses().that().resideInAnyPackage(DOMAIN)
                    .should().dependOnClassesThat().resideInAnyPackage("jakarta..", "io.jsonwebtoken..",
                            "org.hibernate..", "com.querydsl..", "org.springframework.data..", "org.springframework.web..",
                            "org.springframework.http..", "org.springframework.security..")
                    .because("계층 방향만 보면 라이브러리를 거쳐 들어온 의존은 잡히지 않는다");

    @ArchTest
    static final ArchRule 요청은_업무_규칙을_판정하지_않는다 =
            noClasses().that().haveSimpleNameEndingWith("Req")
                    .should().dependOnClassesThat().haveSimpleName("BaseException")
                    .orShould().dependOnClassesThat().haveSimpleName("ResultCode")
                    .because("요청은 값을 옮긴다. 거절은 domain 이나 service 가 한다");

    @ArchTest
    static final ArchRule 응답은_팩터리로만_만든다 =
            noClasses().that().resideInAnyPackage(SERVICE)
                    .should().callConstructorWhere(target(owner(simpleNameEndingWith("Res"))))
                    .orShould().callMethodWhere(target(owner(simpleNameEndingWith("Res"))).and(target(name("builder"))))
                    .because("서비스가 응답 칸을 채우면 같은 응답이 두 모양이 된다. Res.from · of 를 쓴다");

    @ArchTest
    static final ArchRule 전체_삭제는_포트에_없다 =
            noMethods().that().areDeclaredInClassesThat().resideInAnyPackage(PORT_OUT)
                    .should().haveNameMatching("deleteAll(InBatch)?")
                    .because("테스트 청소용 전체 삭제를 운영 코드가 부를 수 있게 된다. 테스트는 JpaRepository 를 쓴다");

    @ArchTest
    static final ArchRule 소프트_삭제_엔티티는_바뀐_칸만_쓴다 =
            classes().that().areAnnotatedWith(SQLDelete.class)
                    .should().beAnnotatedWith(DynamicUpdate.class)
                    .because("모든 칸을 쓰면 동시에 지운 행의 is_deleted 를 되돌려 살려 낸다");

    @ArchTest
    static final ArchRule 벌크_수정은_비우기_전에_내려쓴다 =
            methods().that().areAnnotatedWith(Modifying.class)
                    .should(flushBeforeClear())
                    .because("내려쓰지 않고 비우면 아직 저장되지 않은 이벤트 발행 기록이 사라진다");

    @ArchTest
    static final ArchRule 열거형은_이름으로_저장한다 =
            fields().that().areAnnotatedWith(Enumerated.class)
                    .should(beStoredByName())
                    .because("순서로 저장하면 상수를 끼워 넣는 순간 옛 행의 뜻이 바뀐다");

    @ArchTest
    static final ArchRule 애플리케이션은_전송과_저장_기술을_모른다 =
            noClasses().that().resideInAnyPackage(APPLICATION)
                    .should().dependOnClassesThat().resideInAnyPackage("jakarta..", "io.jsonwebtoken..",
                            "com.nimbusds..", "org.hibernate..", "com.querydsl..", "org.springframework.data..",
                            "org.springframework.dao..", "org.springframework.web..", "org.springframework.http..",
                            "org.springframework.security..", "org.springframework.mail..")
                    .because("요청 헤더 · 토큰 형식 · 메일은 바깥의 사정이다. 포트 뒤에 둔다");

    @ArchTest
    static final ArchRule 전역은_도메인을_모른다 =
            noClasses().that().resideInAPackage("com.moneyminder.global..")
                    .should().dependOnClassesThat().resideInAPackage("com.moneyminder.domain..")
                    .because("모든 도메인이 global 을 쓴다. 거꾸로 알면 전체가 한 덩어리로 순환한다");

    @ArchTest
    static final ArchRule 들어오는_어댑터는_메일을_직접_보내지_않는다 =
            noClasses().that().resideInAnyPackage(PRESENTATION)
                    .should().dependOnClassesThat().resideInAnyPackage("org.springframework.mail..", "jakarta.mail..")
                    .because("리스너는 유스케이스를 부르고, 보내는 일은 adapter.out 이 한다");

    @ArchTest
    static final ArchRule 웹은_트랜잭션을_열지_않는다 =
            noClasses().that().resideInAnyPackage(REQUEST_HANDLING)
                    .should().dependOnClassesThat().resideInAPackage("org.springframework.transaction..")
                    .because("바깥 서버를 부르는 동안 DB 연결을 쥐고 있게 된다. 경계는 서비스가 정한다");

    @ArchTest
    static final ArchRule 모니터링은_이벤트로만_만난다 =
            noClasses().that().resideInAnyPackage("com.moneyminder.domain..", "com.moneyminder.global..")
                    .should().dependOnClassesThat().resideInAPackage("com.moneyminder.monitoring..")
                    .because("실패한 쪽은 이벤트만 낸다. 알릴지 · 어디로 보낼지는 monitoring 이 정한다");

    @ArchTest
    static final ArchRule 모니터링은_업무를_모른다 =
            noClasses().that().resideInAPackage("com.moneyminder.monitoring..")
                    .should().dependOnClassesThat().resideInAPackage("com.moneyminder.domain..")
                    .because("알림이 업무 모델을 알면 도메인을 고칠 때마다 알림이 깨진다");
}
