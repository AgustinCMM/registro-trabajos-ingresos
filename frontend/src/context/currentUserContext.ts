import { createContext, useContext } from 'react';
import type { User } from '../types/auth.types';

export interface CurrentUserContextValue {
  currentUser: User | null;
  setCurrentUser: (user: User | null) => void;
}

export const CurrentUserContext = createContext<CurrentUserContextValue>({
  currentUser: null,
  setCurrentUser: () => undefined,
});

export function useCurrentUser() {
  return useContext(CurrentUserContext);
}
