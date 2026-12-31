/** 처음 시작할 때 고르는 고정 지출. 금액은 사람마다 달라 넣지 않는다. */
export type BillPreset = { name: string; categoryId: string };

export const BILL_PRESETS: BillPreset[] = [
  { name: '통신비', categoryId: 'telecom' },
  { name: '월세', categoryId: 'living' },
  { name: '관리비', categoryId: 'living' },
  { name: '보험료', categoryId: 'etc' },
  { name: '넷플릭스', categoryId: 'subscription' },
  { name: '유튜브 프리미엄', categoryId: 'subscription' },
  { name: '티빙', categoryId: 'subscription' },
  { name: '헬스장', categoryId: 'health' },
];
