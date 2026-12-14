import { create } from 'zustand';

export const ME_SPACE = 'me';

type State = {
  space: string;
  setSpace: (space: string) => void;
};

export const useSpace = create<State>()((set) => ({
  space: ME_SPACE,
  setSpace: (space) => set({ space }),
}));
