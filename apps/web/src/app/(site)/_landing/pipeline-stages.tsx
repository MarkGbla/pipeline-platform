'use client';

import { useEffect, useRef } from 'react';
import { StageDiagram, type StageId } from './stage-diagram';
import styles from './pipeline-stages.module.css';

type Stage = { id: StageId; title: string; body: string };

export function PipelineStages({ stages }: { stages: Stage[] }) {
  const list = useRef<HTMLOListElement>(null);

  useEffect(() => {
    const cards = list.current?.children;
    if (!cards || !('IntersectionObserver' in window)) return;

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          entry.target.setAttribute('data-entered', '');
          observer.unobserve(entry.target);
        }
      },
      { threshold: 0.25 },
    );
    for (const card of cards) observer.observe(card);
    return () => observer.disconnect();
  }, []);

  return (
    <ol ref={list} role="list" className={styles.grid}>
      {stages.map((stage, index) => (
        <li key={stage.id} data-stage={stage.id} className={styles.card}>
          <div className={styles.copy}>
            <span aria-hidden className={styles.step} data-num>
              {String(index + 1).padStart(2, '0')}
            </span>
            <h3>{stage.title}</h3>
            <p>{stage.body}</p>
          </div>
          <div className={styles.art}>
            <StageDiagram stage={stage.id} />
          </div>
        </li>
      ))}
    </ol>
  );
}
