interface ProvisionalNoticeProps {
  title: string;
}

/** Aviso usado nas páginas provisórias até cada tarefa entregar o conteúdo real. */
export function ProvisionalNotice({ title }: ProvisionalNoticeProps) {
  return (
    <section aria-labelledby="provisional-title">
      <h1 id="provisional-title">{title}</h1>
      <p>Página provisória. O conteúdo chega nas próximas tarefas.</p>
    </section>
  );
}
