interface ProvisionalNoticeProps {
  title: string;
}

/** Aviso usado nas páginas provisórias até cada tarefa entregar o conteúdo real. */
export function ProvisionalNotice({ title }: ProvisionalNoticeProps) {
  return (
    <section aria-labelledby="provisional-title" className="page-container section-y">
      <h1 id="provisional-title" className="motion-reveal text-h1">
        {title}
      </h1>
      <p className="motion-reveal mt-4 max-w-(--container-prose) text-lead text-muted [--i:1]">
        Página provisória. O conteúdo chega nas próximas tarefas.
      </p>
    </section>
  );
}
