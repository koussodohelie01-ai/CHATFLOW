import { Feed } from '@/components/feed';
import { AppShell } from '@/components/shell';

export default function HomeScreen() {
  return (
    <AppShell active="home" title="Accueil">
      <Feed />
    </AppShell>
  );
}
