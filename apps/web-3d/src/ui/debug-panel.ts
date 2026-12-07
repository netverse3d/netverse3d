export const DEBUG_PARAM = 'debug';

export function debugPanelEnabled(environment: string | undefined, search: string): boolean {
  return environment === 'development' || new URLSearchParams(search).has(DEBUG_PARAM);
}
