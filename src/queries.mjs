// Only these fixed phrases reach MCP. Trace fields and text stay local.
export const queries = {
  late: 'late final arrival',
  omitted: 'omitted context',
  future: 'early endpoint',
  uncovered: 'missing coverage',
  unknown: 'unknown request membership',
  overlap: 'concurrent playout',
  pause: 'playback inside a pause',
  unobserved: 'unobserved rendering',
  silent: 'observed silence',
  clocks: 'unverified clocks',
  complete: 'complete span accounting',
};
