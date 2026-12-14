package com.moneyminder.architecture;

import static com.moneyminder.architecture.ArchConditions.beInLowerCasePackage;
import static com.moneyminder.architecture.ArchConditions.beReadOnlyTransactional;
import static com.moneyminder.architecture.ArchConditions.meetOtherDomainsOnlyThroughPorts;
import static com.moneyminder.architecture.ArchConditions.sitInsideASubDomain;
import static com.tngtech.archunit.base.DescribedPredicate.not;
import static com.tngtech.archunit.core.domain.JavaClass.Predicates.resideInAPackage;
import static com.tngtech.archunit.lang.syntax.ArchRuleDefinition.classes;
import static com.tngtech.archunit.lang.syntax.ArchRuleDefinition.methods;
import static com.tngtech.archunit.lang.syntax.ArchRuleDefinition.noClasses;

import com.tngtech.archunit.core.importer.ImportOption;
import com.tngtech.archunit.junit.AnalyzeClasses;
import com.tngtech.archunit.junit.ArchTest;
import com.tngtech.archunit.lang.ArchRule;
import com.tngtech.archunit.library.freeze.FreezingArchRule;

/**
 * 기존 위반은 archunit_store 에 동결돼 통과하고, 새 위반만 실패한다.
 * 동결 목록을 하나씩 비우는 것이 리팩토링의 진행률이다.
 */
@AnalyzeClasses(packages = "com.moneyminder", importOptions = ImportOption.DoNotIncludeTests.class)
class LayerDependencyTest {

    private static final String[] DOMAIN = SubDomains.layer("domain..");
    private static final String[] APPLICATION = SubDomains.layer("application..");
    private static final String[] SERVICE = SubDomains.layer("application.service..");
    private static final String[] PRESENTATION = SubDomains.layer("adapter.in..");
    private static final String[] INFRASTRUCTURE = SubDomains.layer("adapter.out..");
    private static final String[] OUTSIDE_APPLICATION = SubDomains.layer("adapter..");
    private static final String[] APPLICATION_AND_PRESENTATION =
            SubDomains.layer("application..", "adapter.in..");

    @ArchTest
    static final ArchRule 도메인은_인프라를_모른다 = FreezingArchRule.freeze(
            noClasses().that().resideInAnyPackage(DOMAIN)
                    .should().dependOnClassesThat().resideInAnyPackage(INFRASTRUCTURE)
                    .as("domain 계층은 infrastructure 를 import 하지 않는다")
                    .because("의존은 안쪽으로만 흐른다 — 저장소를 바꿔도 도메인은 그대로여야 한다"));

    @ArchTest
    static final ArchRule 도메인은_서비스를_모른다 = FreezingArchRule.freeze(
            noClasses().that().resideInAnyPackage(DOMAIN)
                    .should().dependOnClassesThat().resideInAnyPackage(APPLICATION_AND_PRESENTATION)
                    .as("domain 계층은 application·presentation 을 import 하지 않는다")
                    .because("조회 결과를 DTO 로 바로 받으려다 계층이 뒤집혔다"));

    @ArchTest
    static final ArchRule 인프라는_화면을_모른다 = FreezingArchRule.freeze(
            noClasses().that().resideInAnyPackage(INFRASTRUCTURE)
                    .should().dependOnClassesThat().resideInAnyPackage(PRESENTATION)
                    .as("infrastructure 는 presentation 을 import 하지 않는다"));

    @ArchTest
    static final ArchRule 애플리케이션은_어댑터를_모른다 = FreezingArchRule.freeze(
            noClasses().that().resideInAnyPackage(APPLICATION)
                    .should().dependOnClassesThat().resideInAnyPackage(OUTSIDE_APPLICATION)
                    .as("application 은 adapter 를 import 하지 않는다")
                    .because("바깥은 포트를 구현하거나 호출할 뿐, 안쪽이 바깥을 알면 교체할 수 없다"));

    @ArchTest
    static final ArchRule 웹은_들어오는_포트만_부른다 = FreezingArchRule.freeze(
            noClasses().that().resideInAnyPackage(PRESENTATION)
                    .should().dependOnClassesThat().resideInAnyPackage(SERVICE)
                    .orShould().dependOnClassesThat(
                            com.tngtech.archunit.core.domain.JavaClass.Predicates.resideInAnyPackage(APPLICATION)
                                    .and(com.tngtech.archunit.core.domain.properties.HasName.Predicates
                                            .nameMatching(".*Service")))
                    .as("Controller 는 Service 구현이 아니라 UseCase·Query 포트를 부른다"));

    @ArchTest
    static final ArchRule 도메인끼리는_포트로만_만난다 = FreezingArchRule.freeze(
            classes().that().resideInAPackage("com.moneyminder.domain..")
                    .should(meetOtherDomainsOnlyThroughPorts())
                    .because("다른 도메인은 adapter.out 에서 상대의 application.port.in 으로만 부른다"));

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
    static final ArchRule 패키지는_소문자다 = FreezingArchRule.freeze(
            classes().that().resideInAPackage("com.moneyminder..")
                    .should(beInLowerCasePackage()));

    @ArchTest
    static final ArchRule 리포지토리_구현은_인프라에_있다 = FreezingArchRule.freeze(
            classes().that().haveSimpleNameEndingWith("RepositoryImpl")
                    .or().haveSimpleNameEndingWith("JpaRepository")
                    .should().resideInAnyPackage(INFRASTRUCTURE)
                    .as("Repository 구현체는 infrastructure 아래 둔다"));

    @ArchTest
    static final ArchRule 조회는_읽기전용이다 = FreezingArchRule.freeze(
            methods().that().areDeclaredInClassesThat().haveSimpleNameEndingWith("Service")
                    .and().arePublic()
                    .and().haveNameStartingWith("get")
                    .should(beReadOnlyTransactional())
                    .because("쓰기 트랜잭션으로 조회가 돌면 flush·dirty check 비용을 그대로 문다"));
}
