import type { ReactNode } from 'react';

export function CustomerNotice({ title, description, children }: {
  title: string;
  description: string;
  children: ReactNode;
}) {
  return <main className="version-a-unavailable-book"><section>
    <div><h1>{title}</h1><p>{description}</p>{children}</div>
    <div className="version-a-unavailable-art" aria-hidden="true">
      <img src="/bluebook/version-a/home/orange-book.png" alt=""/>
      <img src="/bluebook/version-a/home/midnight-book.png" alt=""/>
    </div>
  </section></main>;
}
