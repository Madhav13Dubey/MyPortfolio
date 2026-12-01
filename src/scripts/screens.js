// The 12 real SQLMind screenshots (src/assets/images/text2sql). One source of truth for both the
// inline tour in "Selected work" and the pop-up viewer. Images load lazily, only when asked for.
const urls = import.meta.glob('/src/assets/images/text2sql/**/*.webp', {
  query: '?url',
  import: 'default',
});

export const loadImage = (file) => urls[`/src/assets/images/text2sql/${file}.webp`]?.();

// [file, title, caption, short callout shown on the screen in the tour]
export const SCREENS = [
  [
    '01-landing',
    'Landing',
    'SQLMind opens with a clear empty state: connect a database, then just ask.',
    'Start here',
  ],
  [
    '02-connect',
    'Connect your database',
    'Host, port, schema and a read-only user. Only table metadata is read, never the rows.',
    'Read-only access',
  ],
  [
    '03-schema',
    'Schema discovery',
    'Tables and columns are scanned to build the SQL context the model works from.',
    'Schema scanned',
  ],
  [
    '04-ready',
    'Setup complete',
    'Start querying straight away, or browse the discovered catalog.',
    'Ready to query',
  ],
  [
    '05-pipeline-idle',
    'Ready to query',
    'Suggested prompts, plus a live tracker for every pipeline stage from guardrails to execution.',
    '7-stage pipeline',
  ],
  [
    '06-pipeline-running',
    'Pipeline in action',
    'Each stage lights up as the question moves through guardrails, retrieval, prompting, generation and validation.',
    'Guardrails first',
  ],
  [
    '07-result',
    'SQL and insights',
    'The generated SQL, an AI summary of the result and the raw response, with CSV export. (Sensitive data blurred.)',
    'SQL generated',
  ],
  [
    '08-history',
    'Query history',
    'Every question is logged, searchable and filterable by source database.',
    'Every query logged',
  ],
  [
    '09-databases',
    'Database connections',
    'Manage connections and see which one is active. (Connection details blurred.)',
    'Connections managed',
  ],
  [
    '10-count',
    'Aggregate questions',
    'Plain-English questions become precise queries, like counting the assets in a table.',
    'English in, SQL out',
  ],
  [
    '11-guardrail-offtopic',
    'Guardrail: off-topic',
    'Questions unrelated to the data are rejected before any SQL is generated.',
    'Off-topic rejected',
  ],
  [
    '12-guardrail-delete',
    'Guardrail: unsafe SQL',
    'Destructive requests are blocked: "Unauthorized SQL keywords detected."',
    'Unsafe SQL blocked',
  ],
].map(([file, title, caption, chip]) => ({ file, title, caption, chip }));
