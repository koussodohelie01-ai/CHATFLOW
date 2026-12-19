import { useRouter } from 'expo-router';
import { Pressable, Text } from 'react-native';

import { AppShell } from '@/components/shell';
import { Card, H, s } from '@/components/ui';
import { C } from '@/lib/theme';

const P = ({ children }: { children: React.ReactNode }) => (
  <Text style={{ color: C.body, fontSize: 14, lineHeight: 22 }}>{children}</Text>
);

export default function ConfidentialiteScreen() {
  const router = useRouter();
  return (
    <AppShell active="parametres" title="Politique de confidentialité">
      <Pressable onPress={() => router.back()}>
        <Text style={{ color: C.soft, fontSize: 13 }}>← Retour</Text>
      </Pressable>
      <Card>
        <P>
          Cette politique explique quelles informations CHATFLOW conserve et comment elles sont
          utilisées. Dernière mise à jour : décembre 2026.
        </P>
      </Card>

      <H>Les informations que nous conservons</H>
      <Card>
        <P>• Votre nom d'utilisateur et votre mot de passe (le mot de passe est stocké sous forme chiffrée, nous ne pouvons pas le lire).</P>
        <P>• Votre photo de profil et la courte description que vous choisissez d'ajouter.</P>
        <P>• Vos messages, messages vocaux, photos et fichiers échangés dans les conversations.</P>
        <P>• Vos publications, commentaires, j'aime, vidéos, statuts et annonces de la marketplace.</P>
        <P>• Vos invitations et la liste de vos amis.</P>
      </Card>

      <H>Qui peut voir quoi</H>
      <Card>
        <P>• Les messages et médias d'une conversation ne sont visibles que par les membres de cette conversation.</P>
        <P>• Votre nom, votre photo, vos publications, vidéos, statuts et annonces sont visibles par les autres utilisateurs de CHATFLOW.</P>
        <P>• Les statuts disparaissent automatiquement au bout de 24 heures.</P>
        <P>• Les photos et vidéos publiées sur l'accueil, les statuts et la marketplace sont accessibles à toute personne qui possède leur adresse.</P>
      </Card>

      <H>Appels audio et vidéo</H>
      <Card>
        <P>Les appels passent directement entre les deux appareils. CHATFLOW n'enregistre ni le son ni l'image des appels.</P>
      </Card>

      <H>Ce que nous ne faisons pas</H>
      <Card>
        <P>Nous ne vendons pas vos informations et nous n'affichons pas de publicités.</P>
      </Card>

      <H>Hébergement</H>
      <Card>
        <P>Les données sont conservées chez nos prestataires d'hébergement (Supabase pour la base de données et les fichiers, Render pour le site).</P>
      </Card>

      <H>Vos choix</H>
      <Card>
        <P>Vous pouvez à tout moment modifier votre photo et votre description dans les Paramètres, et supprimer vos publications, statuts, commentaires et annonces. Pour demander la suppression de votre compte et de vos données, contactez l'administrateur de CHATFLOW.</P>
      </Card>
      <Text style={s.muted}> </Text>
    </AppShell>
  );
}
