import { Feed } from '@/components/feed';
import { AppShell } from '@/components/shell';

export default function VideosScreen() {
  return (
    <AppShell active="videos" title="Vidéos">
      <Feed videosOnly />
    </AppShell>
  );
}
