import 'react-native-url-polyfill/auto';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient } from '@supabase/supabase-js';
import { Platform } from 'react-native';

export const SUPABASE_URL = 'https://feudsapwnrcgyelmjrjf.supabase.co';
export const SUPABASE_KEY = 'sb_publishable_NVAKFA5mtPFKQ5MaMHf21w_huAUu0Wj';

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

// Les comptes se créent avec un nom d'utilisateur : l'adresse interne est
// dérivée du nom et n'est jamais montrée ni utilisée pour envoyer de mail.
export const usernameToEmail = (name: string) =>
  `${name.trim().toLowerCase()}@chatflow.app`;
