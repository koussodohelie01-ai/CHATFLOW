import 'react-native-url-polyfill/auto';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient } from '@supabase/supabase-js';
import { Platform } from 'react-native';

const SUPABASE_URL = 'https://feudsapwnrcgyelmjrjf.supabase.co';
const SUPABASE_KEY = 'sb_publishable_NVAKFA5mtPFKQ5MaMHf21w_huAUu0Wj';

// Pas de stockage pendant le rendu serveur du web (pas de window).
const noStorage = Platform.OS === 'web' && typeof window === 'undefined';

export const supabase = createClient(SUPABASE_URL, SUPABASE_KEY, {
  auth: {
    storage: noStorage ? undefined : AsyncStorage,
    autoRefreshToken: true,
    persistSession: !noStorage,
    detectSessionInUrl: false,
  },
});
