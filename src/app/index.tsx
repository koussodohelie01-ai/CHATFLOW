import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import {
  Image,
  Platform,
  Pressable,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { PickFile } from '@/components/filepick';
import { useAuth } from '@/context/auth';
import { setAvatar } from '@/lib/storage';
import {
  SUPABASE_KEY,
  SUPABASE_URL,
  supabase,
  usernameToEmail,
} from '@/lib/supabase';

type ScreenMode = 'home' | 'login' | 'signup';

export default function HomeScreen() {
  const [mode, setMode] = useState<ScreenMode>('home');
  const [notice, setNotice] = useState('');

  const isWeb = Platform.OS === 'web';

  const router = useRouter();
  const { session } = useAuth();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [photo, setPhoto] = useState<{ blob: Blob; name: string; mime: string; preview: string } | null>(null);

  useEffect(() => {
    if (session) router.replace('/home');
  }, [session]);

  async function submit() {
    setNotice('');
    const name = username.trim();
    if (!name || !password) {
      setNotice("Entrez votre nom d'utilisateur et votre mot de passe.");
      return;
    }
    setLoading(true);
    try {
      if (mode === 'signup') {
        const res = await fetch(`${SUPABASE_URL}/functions/v1/signup`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            apikey: SUPABASE_KEY,
          },
          body: JSON.stringify({ username: name, password }),
        });
        const out = await res.json().catch(() => ({}));
        if (!res.ok) {
          setNotice(out.error ?? 'Impossible de créer le compte.');
          setLoading(false);
          return;
        }
      }
      const { error } = await supabase.auth.signInWithPassword({
        email: usernameToEmail(name),
        password,
      });
      if (error) setNotice("Nom d'utilisateur ou mot de passe incorrect.");
      else if (mode === 'signup' && photo) {
        try {
          await setAvatar(photo.blob, photo.name, photo.mime);
        } catch {}
      }
    } catch {
      setNotice('Connexion impossible. Vérifiez votre réseau.');
    }
    setLoading(false);
  }

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar barStyle="light-content" />

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.container}>
          <View style={styles.header}>
            <View style={styles.brand}>
              <View style={styles.logo}>
                <Text style={styles.logoText}>C</Text>
              </View>
              <Text style={styles.brandName}>CHATFLOW</Text>
            </View>

            <View style={styles.onlineBadge}>
              <View style={styles.onlineDot} />
              <Text style={styles.onlineText}>Nouvelle expérience</Text>
            </View>
          </View>

          {mode === 'home' ? (
            <View
              style={[
                styles.main,
                isWeb ? styles.mainWeb : styles.mainMobile,
              ]}
            >
              <View style={styles.presentation}>
                <View style={styles.tag}>
                  <Text style={styles.tagText}>
                    ✦ LA COMMUNICATION AUTREMENT
                  </Text>
                </View>

                <Text style={styles.title}>
                  Vos échanges,{'\n'}
                  <Text style={styles.titleGradient}>sans limites.</Text>
                </Text>

                <Text style={styles.description}>
                  Discutez, partagez vos moments, passez des appels audio
                  et vidéo. Retrouvez vos proches dans un seul espace.
                </Text>

                <View style={styles.features}>
                  <Feature icon="✉" label="Messages instantanés" />
                  <Feature icon="◉" label="Appels audio et vidéo" />
                  <Feature icon="✦" label="Stories et partage" />
                </View>

                <View style={styles.actions}>
                  <Pressable
                    style={styles.primaryButton}
                    onPress={() => {
                      setMode('signup');
                      setNotice('');
                    }}
                  >
                    <Text style={styles.primaryButtonText}>
                      Créer un compte
                    </Text>
                    <Text style={styles.buttonArrow}>→</Text>
                  </Pressable>

                  <Pressable
                    style={styles.secondaryButton}
                    onPress={() => {
                      setMode('login');
                      setNotice('');
                    }}
                  >
                    <Text style={styles.secondaryButtonText}>
                      Se connecter
                    </Text>
                  </Pressable>
                </View>

                <Text style={styles.smallText}>
                  CHATFLOW · Votre univers de communication
                </Text>
              </View>

              <View style={styles.preview}>
                <View style={styles.previewHeader}>
                  <View>
                    <Text style={styles.previewBrand}>CHATFLOW</Text>
                    <Text style={styles.previewSubtitle}>
                      Vos conversations
                    </Text>
                  </View>
                  <View style={styles.previewIcon}>
                    <Text style={styles.previewIconText}>✦</Text>
                  </View>
                </View>

                <View style={styles.searchBar}>
                  <Text style={styles.searchText}>
                    ⌕  Rechercher une conversation...
                  </Text>
                </View>

                <Text style={styles.sectionTitle}>STORIES</Text>

                <View style={styles.stories}>
                  <Story color="#6C5CE7" initial="+" name="Ajouter" />
                  <Story color="#2479E8" initial="A" name="Alex" />
                  <Story color="#A34EDD" initial="M" name="Mia" />
                  <Story color="#E27691" initial="J" name="Jordan" />
                </View>

                <View style={styles.divider} />

                <View style={styles.conversationTitle}>
                  <Text style={styles.sectionTitle}>MESSAGES</Text>
                  <Text style={styles.mutedText}>Tout voir</Text>
                </View>

                <Conversation
                  initial="A"
                  color="#2479E8"
                  name="Alex Morgan"
                  message="Salut ! Comment vas-tu ?"
                  time="14:32"
                  unread="2"
                />

                <Conversation
                  initial="M"
                  color="#A34EDD"
                  name="Mia Laurent"
                  message="La photo est magnifique !"
                  time="13:48"
                />

                <Conversation
                  initial="G"
                  color="#E27691"
                  name="Groupe des amis"
                  message="Jordan : À ce soir !"
                  time="12:16"
                  unread="5"
                />

                <Conversation
                  initial="S"
                  color="#16A085"
                  name="Sarah"
                  message="Appel vidéo manqué"
                  time="Hier"
                />

                <View style={styles.previewFooter}>
                  <Text style={styles.footerIcon}>⌂</Text>
                  <Text style={styles.footerIcon}>✉</Text>
                  <Text style={styles.footerIcon}>◉</Text>
                  <Text style={styles.footerIcon}>⚙</Text>
                </View>
              </View>
            </View>
          ) : (
            <View style={styles.authContainer}>
              <View style={styles.authCard}>
                <Pressable
                  onPress={() => {
                    setMode('home');
                    setNotice('');
                  }}
                >
                  <Text style={styles.backButton}>← Retour à l'accueil</Text>
                </Pressable>

                <View style={styles.authLogo}>
                  <Text style={styles.logoText}>C</Text>
                </View>

                <Text style={styles.authTitle}>
                  {mode === 'signup'
                    ? 'Rejoignez CHATFLOW'
                    : 'Bon retour !'}
                </Text>

                <Text style={styles.authDescription}>
                  {mode === 'signup'
                    ? 'Créez votre compte et commencez à communiquer.'
                    : 'Connectez-vous pour retrouver vos conversations.'}
                </Text>

                {mode === 'signup' && (
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
                    <View
                      style={{
                        width: 64,
                        height: 64,
                        borderRadius: 32,
                        backgroundColor: '#1B2740',
                        borderWidth: 1,
                        borderColor: '#34415F',
                        alignItems: 'center',
                        justifyContent: 'center',
                        overflow: 'hidden',
                      }}
                    >
                      {photo ? (
                        <Image source={{ uri: photo.preview }} style={{ width: 64, height: 64 }} />
                      ) : (
                        <Text style={{ fontSize: 26 }}>👤</Text>
                      )}
                    </View>
                    <View style={{ flex: 1, gap: 4 }}>
                      <Text style={styles.inputLabel}>Photo de profil (facultatif)</Text>
                      <PickFile
                        accept="image/*"
                        label="Choisir une photo"
                        maxMB={10}
                        onPick={(blob, name, mime) =>
                          setPhoto({ blob, name, mime, preview: URL.createObjectURL(blob) })
                        }
                      />
                    </View>
                  </View>
                )}

                <Text style={styles.inputLabel}>Nom d'utilisateur</Text>
                <TextInput
                  style={styles.input}
                  value={username}
                  onChangeText={setUsername}
                  placeholder="Votre nom"
                  placeholderTextColor="#78849C"
                  autoCapitalize="none"
                  autoCorrect={false}
                />

                <Text style={styles.inputLabel}>Mot de passe</Text>
                <TextInput
                  style={styles.input}
                  value={password}
                  onChangeText={setPassword}
                  placeholder="Votre mot de passe"
                  placeholderTextColor="#78849C"
                  secureTextEntry
                />

                <Pressable
                  style={styles.primaryButton}
                  onPress={submit}
                  disabled={loading}
                >
                  <Text style={styles.primaryButtonText}>
                    {loading
                      ? 'Patientez...'
                      : mode === 'signup'
                        ? 'Créer mon compte'
                        : 'Se connecter'}
                  </Text>
                  <Text style={styles.buttonArrow}>→</Text>
                </Pressable>

                {notice !== '' && (
                  <Text style={styles.notice}>{notice}</Text>
                )}

                <Pressable
                  onPress={() => {
                    setMode(mode === 'signup' ? 'login' : 'signup');
                    setNotice('');
                  }}
                >
                  <Text style={styles.switchText}>
                    {mode === 'signup'
                      ? 'Déjà inscrit ? Se connecter'
                      : 'Pas encore de compte ? S’inscrire'}
                  </Text>
                </Pressable>
              </View>
            </View>
          )}

          <Text style={styles.copyright}>
            © 2026 CHATFLOW. Tous droits réservés.
          </Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

function Feature({ icon, label }: { icon: string; label: string }) {
  return (
    <View style={styles.feature}>
      <Text style={styles.featureIcon}>{icon}</Text>
      <Text style={styles.featureText}>{label}</Text>
    </View>
  );
}

function Story({
  color,
  initial,
  name,
}: {
  color: string;
  initial: string;
  name: string;
}) {
  return (
    <View style={styles.story}>
      <View style={[styles.storyCircle, { borderColor: color }]}>
        <View style={[styles.storyInner, { backgroundColor: color }]}>
          <Text style={styles.storyInitial}>{initial}</Text>
        </View>
      </View>
      <Text style={styles.storyName}>{name}</Text>
    </View>
  );
}

function Conversation({
  initial,
  color,
  name,
  message,
  time,
  unread,
}: {
  initial: string;
  color: string;
  name: string;
  message: string;
  time: string;
  unread?: string;
}) {
  return (
    <View style={styles.conversation}>
      <View style={[styles.avatar, { backgroundColor: color }]}>
        <Text style={styles.avatarText}>{initial}</Text>
      </View>

      <View style={styles.conversationInfo}>
        <Text style={styles.personName}>{name}</Text>
        <Text style={styles.lastMessage} numberOfLines={1}>
          {message}
        </Text>
      </View>

      <View style={styles.messageMeta}>
        <Text style={styles.messageTime}>{time}</Text>
        {unread && (
          <View style={styles.unreadBadge}>
            <Text style={styles.unreadText}>{unread}</Text>
          </View>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#080B18',
  },
  scrollContent: {
    flexGrow: 1,
  },
  container: {
    width: '100%',
    maxWidth: 1180,
    alignSelf: 'center',
    paddingHorizontal: 24,
    paddingVertical: 22,
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 48,
  },
  brand: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  logo: {
    height: 46,
    width: 46,
    borderRadius: 15,
    backgroundColor: '#6658F5',
    alignItems: 'center',
    justifyContent: 'center',
  },
  logoText: {
    color: '#FFFFFF',
    fontSize: 29,
    fontWeight: '900',
  },
  brandName: {
    color: '#FFFFFF',
    fontSize: 23,
    fontWeight: '900',
    letterSpacing: 2,
  },
  onlineBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#151D31',
    borderWidth: 1,
    borderColor: '#283451',
    borderRadius: 30,
    paddingHorizontal: 13,
    paddingVertical: 9,
    gap: 8,
  },
  onlineDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#36D69A',
  },
  onlineText: {
    color: '#B9C5DF',
    fontSize: 12,
  },
  main: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 48,
  },
  mainWeb: {
    flexDirection: 'row',
  },
  mainMobile: {
    flexDirection: 'column',
  },
  presentation: {
    flex: 1,
    width: '100%',
    gap: 23,
  },
  tag: {
    alignSelf: 'flex-start',
    backgroundColor: '#191B3B',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#38336F',
    paddingHorizontal: 14,
    paddingVertical: 9,
  },
  tagText: {
    color: '#A99DFF',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1,
  },
  title: {
    color: '#FFFFFF',
    fontSize: 47,
    fontWeight: '900',
    lineHeight: 57,
    letterSpacing: -1.5,
  },
  titleGradient: {
    color: '#9588FF',
  },
  description: {
    color: '#A4AEC4',
    fontSize: 16,
    lineHeight: 27,
    maxWidth: 480,
  },
  features: {
    gap: 13,
  },
  feature: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  featureIcon: {
    color: '#9C8FFF',
    fontSize: 19,
    width: 25,
  },
  featureText: {
    color: '#D9E0EF',
    fontSize: 14,
  },
  actions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 13,
  },
  primaryButton: {
    backgroundColor: '#6558F5',
    borderRadius: 13,
    paddingHorizontal: 20,
    paddingVertical: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 16,
  },
  primaryButtonText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '800',
  },
  buttonArrow: {
    color: '#FFFFFF',
    fontSize: 19,
    fontWeight: '700',
  },
  secondaryButton: {
    borderWidth: 1,
    borderColor: '#3A4562',
    borderRadius: 13,
    paddingHorizontal: 21,
    paddingVertical: 16,
  },
  secondaryButtonText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },
  smallText: {
    color: '#66718B',
    fontSize: 11,
  },
  preview: {
    width: '100%',
    maxWidth: 425,
    backgroundColor: '#11182B',
    borderColor: '#283451',
    borderWidth: 1,
    borderRadius: 25,
    padding: 21,
  },
  previewHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 20,
  },
  previewBrand: {
    color: '#FFFFFF',
    fontSize: 17,
    fontWeight: '900',
    letterSpacing: 1.5,
  },
  previewSubtitle: {
    color: '#77849F',
    fontSize: 11,
    marginTop: 5,
  },
  previewIcon: {
    width: 38,
    height: 38,
    borderRadius: 13,
    backgroundColor: '#302D66',
    justifyContent: 'center',
    alignItems: 'center',
  },
  previewIconText: {
    color: '#A99DFF',
    fontSize: 23,
  },
  searchBar: {
    borderRadius: 11,
    backgroundColor: '#1C2740',
    padding: 12,
    marginBottom: 22,
  },
  searchText: {
    color: '#7F8BA5',
    fontSize: 11,
  },
  sectionTitle: {
    color: '#DDE5F7',
    fontSize: 12,
    fontWeight: '900',
    letterSpacing: 1,
  },
  stories: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 15,
    marginBottom: 20,
  },
  story: {
    alignItems: 'center',
    gap: 7,
  },
  storyCircle: {
    width: 54,
    height: 54,
    borderRadius: 27,
    borderWidth: 2,
    justifyContent: 'center',
    alignItems: 'center',
  },
  storyInner: {
    width: 43,
    height: 43,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  storyInitial: {
    color: '#FFFFFF',
    fontSize: 17,
    fontWeight: '900',
  },
  storyName: {
    color: '#AAB6CD',
    fontSize: 10,
  },
  divider: {
    height: 1,
    backgroundColor: '#283451',
    marginBottom: 18,
  },
  conversationTitle: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  mutedText: {
    color: '#8F9BB2',
    fontSize: 11,
  },
  conversation: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
    paddingVertical: 11,
    borderBottomWidth: 1,
    borderBottomColor: '#202A40',
  },
  avatar: {
    width: 43,
    height: 43,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    color: '#FFFFFF',
    fontWeight: '900',
    fontSize: 16,
  },
  conversationInfo: {
    flex: 1,
    gap: 5,
  },
  personName: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 12,
  },
  lastMessage: {
    color: '#8995AE',
    fontSize: 10,
  },
  messageMeta: {
    alignItems: 'flex-end',
    gap: 7,
  },
  messageTime: {
    color: '#78849D',
    fontSize: 9,
  },
  unreadBadge: {
    backgroundColor: '#6558F5',
    minWidth: 18,
    height: 18,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 5,
  },
  unreadText: {
    color: '#FFFFFF',
    fontSize: 9,
    fontWeight: '900',
  },
  previewFooter: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    paddingTop: 18,
  },
  footerIcon: {
    color: '#A99DFF',
    fontSize: 19,
  },
  authContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 30,
  },
  authCard: {
    width: '100%',
    maxWidth: 450,
    backgroundColor: '#11182B',
    borderWidth: 1,
    borderColor: '#283451',
    borderRadius: 24,
    padding: 27,
    gap: 15,
  },
  backButton: {
    color: '#A99DFF',
    fontSize: 13,
    marginBottom: 10,
  },
  authLogo: {
    width: 52,
    height: 52,
    borderRadius: 16,
    backgroundColor: '#6558F5',
    alignItems: 'center',
    justifyContent: 'center',
  },
  authTitle: {
    color: '#FFFFFF',
    fontWeight: '900',
    fontSize: 27,
  },
  authDescription: {
    color: '#9BA8C0',
    fontSize: 13,
    lineHeight: 21,
    marginBottom: 8,
  },
  inputLabel: {
    color: '#D8E0F0',
    fontSize: 12,
    fontWeight: '700',
  },
  input: {
    backgroundColor: '#1B2740',
    borderWidth: 1,
    borderColor: '#34415F',
    borderRadius: 11,
    paddingHorizontal: 14,
    paddingVertical: 14,
    color: '#FFFFFF',
    fontSize: 14,
  },
  notice: {
    color: '#B9ADFF',
    fontSize: 12,
    lineHeight: 19,
  },
  switchText: {
    color: '#A99DFF',
    fontSize: 13,
    textAlign: 'center',
    marginTop: 8,
  },
  copyright: {
    color: '#65718B',
    fontSize: 10,
    textAlign: 'center',
    marginTop: 38,
  },
});
