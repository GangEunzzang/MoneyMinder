import { Linking, ScrollView, Share, StyleSheet } from 'react-native';

import { screenPadding, space } from '@/shared/theme';
import { useCapture } from '@/entities/capture/store';
import {
  ActionArea,
  Band,
  Button,
  ListRow,
  Note,
  ScreenHeader,
  SectionHeader,
  SectionMessage,
  Stack,
  Text,
  ToggleRow,
} from '@/shared/ui';

const LINK = 'moneyminder://capture/paste?auto=1&text=';
const SAMPLE = '[Web발신]\nKB국민카드1*2*승인\n홍*동님\n4,500원 일시불\n12/06 14:30\n스타벅스\n누적34,000원';

const STEPS: { title: string; body: string }[] = [
  {
    title: '1. 메시지 자동화 만들기',
    body: '단축어 앱 → 아래 「자동화」 → 오른쪽 위 + → 「메시지」를 골라요.',
  },
  {
    title: '2. 어떤 문자에 움직일지 정하기',
    body: '「메시지 포함 내용」에 승인 을 적어요. 카드사 번호를 알면 「보낸 사람」도 같이 넣어요. 둘 다 넣으면 둘 다 맞는 문자에만 움직여요. 아래에서 「즉시 실행」을 고르고 「다음」을 눌러요.',
  },
  {
    title: '3. URL 인코딩 넣기',
    body: '「새로운 빈 자동화」 → 동작 검색에서 「URL 인코딩」을 넣어요. 입력 칸은 「단축어 입력」으로 둬요. 문자 내용이 여기로 들어와요.',
  },
  {
    title: '4. 주소 만들기',
    body: `「텍스트」 동작을 넣고 아래 주소를 적은 뒤, 바로 뒤에 변수 「URL 인코딩된 텍스트」를 붙여요.\n\n${LINK}`,
  },
  {
    title: '5. URL 열기 넣기',
    body: '「URL 열기」 동작을 넣고 입력을 위의 「텍스트」로 둬요. 「완료」를 누르면 끝이에요.',
  },
  {
    title: '6. 취소 문자도 받기',
    body: '「승인취소」는 위 자동화가 같이 받아요. 「취소」라고만 오는 카드사가 있으면 포함 내용을 취소 로 바꾼 자동화를 하나 더 만들어요.',
  },
];

export default function CaptureShortcut() {
  const linkAutoSave = useCapture((s) => s.linkAutoSave);
  const setLinkAutoSave = useCapture((s) => s.setLinkAutoSave);

  return (
    <>
      <ScreenHeader title="iPhone 단축어로 자동 기록" />
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <Stack gap="xl" style={styles.group}>
          <SectionMessage
            variant="cautionary"
            title="실제 문자로는 아직 확인하지 못했어요"
            description="링크를 받아 기록하는 쪽은 시뮬레이터에서 확인했어요. 단축어가 실제 카드 문자를 받아 이 링크를 여는 쪽은 실제 iPhone 에서 시험하지 못했어요. 처음 며칠은 내역과 확인함을 같이 봐 주세요."
          />
          <Note>
            iPhone 은 앱이 문자를 직접 읽을 수 없어요. 대신 단축어 앱의 자동화가 문자를 받으면 그 내용을 머니마인더로 넘겨줄 수 있어요. 한 번만 만들어 두면 돼요.
          </Note>
        </Stack>

        <Band thin />

        <Stack gap="xl" style={styles.group}>
          <ToggleRow label="링크로 온 문자 바로 저장" on={linkAutoSave} onChange={setLinkAutoSave} />
          <Note>
            꺼 두면 단축어가 넘긴 문자를 미리보기로만 보여주고, 저장은 직접 눌러야 해요. 단축어를 만든 뒤에 켜 주세요.
          </Note>
        </Stack>

        <Band thin />

        <Stack style={styles.group}>
          <SectionHeader size="xsmall" title="만드는 순서" first />
          {STEPS.map((step, index) => (
            <ListRow
              key={step.title}
              title={step.title}
              below={
                <Text variant="label1Reading" color="inkSoft" selectable>
                  {step.body}
                </Text>
              }
              divider={index > 0}
            />
          ))}
        </Stack>

        <Band thin />

        <Stack style={styles.group}>
          <SectionHeader size="xsmall" title="이렇게 움직여요" first />
          <Note>
            확실하게 읽힌 결제는 누르지 않아도 바로 내역에 들어가고 「자동」으로 표시돼요. 애매한 것, 이미 적은 기록과 겹쳐 보이는 것, 짝을 못 찾은 취소는 확인함으로 가요. 결제 문자가 아니면 아무것도 기록하지 않아요.
          </Note>
          <Note>문자 원문은 저장하지 않아요. 금액 · 가맹점 · 시각 · 카드 끝자리만 남겨요.</Note>
        </Stack>

        <Band thin />

        <Stack style={styles.group}>
          <SectionHeader size="xsmall" title="알아 둘 점" first />
          <Note>
            링크를 열려면 머니마인더가 화면에 떠야 해요. iPhone 이 잠겨 있으면 잠금을 풀 때까지 열리지 않거나 그 문자를 건너뛸 수 있어요. 빠진 결제는 「결제 문자 붙여넣기」로 넣을 수 있어요.
          </Note>
          <Note>
            iOS 를 올린 뒤 자동화가 멈췄다면 「보낸 사람」의 연락처를 지우고 다시 골라 보세요. 같은 번호의 연락처가 여럿이거나 +82 가 붙은 번호에서 멈춘 사례가 있어요.
          </Note>
          <Note>
            같은 문자가 두 번 넘어와도 한 번만 기록해요. 카드 앱 알림으로 받는다면 2번에서 「메시지」 대신 「앱 알림」을 고르면 같은 방식으로 쓸 수 있어요. 이쪽은 확인하지 못했어요.
          </Note>
        </Stack>
      </ScrollView>

      <ActionArea row>
        <Button
          label="주소 내보내기"
          variant="secondary"
          style={styles.action}
          onPress={() => Share.share({ message: LINK })}
        />
        <Button
          label="예시로 시험하기"
          style={styles.action}
          onPress={() => Linking.openURL(`moneyminder://capture/paste?text=${encodeURIComponent(SAMPLE)}`)}
        />
      </ActionArea>
    </>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: screenPadding, paddingBottom: space['7xl'] },
  group: { paddingTop: space.md, paddingBottom: space.md },
  action: { flex: 1 },
});
