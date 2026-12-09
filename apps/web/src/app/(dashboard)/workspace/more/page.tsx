import { getTranslations } from 'next-intl/server';
import { WorkspaceMore } from '@/components/workspace-more';

export async function generateMetadata() {
  const t = await getTranslations('Workspace.tabs');
  return { title: t('more') };
}

export default function WorkspaceMorePage() {
  return <WorkspaceMore />;
}
