export type Rate = { code: string; label: string; value: number; asOf: string };

export type Quote = {
  code: string;
  name: string;
  group: string;
  value: number;
  changePercent: number;
};

export type Market = { rates: Rate[]; quotes: Quote[] };
