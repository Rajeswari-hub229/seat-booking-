import { createContext, useContext } from 'react';
import type { User } from '@supabase/supabase-js';
export const AuthContext = createContext<{ user: User | null; ready: boolean; recovery: boolean }>({ user: null, ready: false, recovery: false });
export const useAccount = () => useContext(AuthContext);
