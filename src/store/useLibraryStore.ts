import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { toCard } from '../lib/customDeck';
import type { CustomCardInput } from '../lib/customDeck';
import type { Card } from '../types';

interface LibraryState {
  favoriteCardIds: string[];
  customCards: Card[];
  toggleFavorite: (id: string) => void;
  addCustomCard: (input: CustomCardInput) => void;
  updateCustomCard: (id: string, input: CustomCardInput) => void;
  removeCustomCard: (id: string) => void;
  /** 匯入卡片；與現有題目完全相同的會略過。回傳實際新增的張數。 */
  importCustomCards: (inputs: CustomCardInput[]) => number;
}

export const useLibraryStore = create<LibraryState>()(
  persist(
    (set, get) => ({
      favoriteCardIds: [],
      customCards: [],
      toggleFavorite: (id) =>
        set((s) => ({
          favoriteCardIds: s.favoriteCardIds.includes(id)
            ? s.favoriteCardIds.filter((f) => f !== id)
            : [id, ...s.favoriteCardIds],
        })),
      addCustomCard: (input) => set((s) => ({ customCards: [toCard(input), ...s.customCards] })),
      updateCustomCard: (id, input) =>
        set((s) => ({
          customCards: s.customCards.map((c) => (c.id === id ? toCard(input, id) : c)),
        })),
      removeCustomCard: (id) =>
        set((s) => ({
          customCards: s.customCards.filter((c) => c.id !== id),
          favoriteCardIds: s.favoriteCardIds.filter((f) => f !== id),
        })),
      importCustomCards: (inputs) => {
        const existing = new Set(get().customCards.map((c) => c.prompt));
        const fresh: Card[] = [];
        for (const input of inputs) {
          if (existing.has(input.prompt)) continue;
          existing.add(input.prompt);
          fresh.push(toCard(input)); // 一律重新產生 id，避免衝突
        }
        if (fresh.length) set((s) => ({ customCards: [...fresh, ...s.customCards] }));
        return fresh.length;
      },
    }),
    {
      name: 'sparkdeck-library',
      version: 1,
      storage: createJSONStorage(() => localStorage),
    },
  ),
);
