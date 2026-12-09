import { Pip } from './pip';
import styles from './pip.module.css';
import { Wordmark } from './wordmark';

export function PipelineBrand() {
  return (
    <>
      <Pip expressive className={`${styles.mark} size-11 shrink-0 md:size-12`} />
      <Wordmark className="hidden h-[15px] w-auto md:block" />
      <span className="sr-only md:hidden">Pipeline</span>
    </>
  );
}
