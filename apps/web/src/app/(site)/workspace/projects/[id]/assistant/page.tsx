import { redirect } from 'next/navigation';

/** The assistant is a floating chat now; old links open it over the project overview. */
export default async function AssistantPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  redirect(`/workspace/projects/${id}?assistant=1`);
}
