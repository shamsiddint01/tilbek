/**
 * Forbids control characters, including the zero byte that PostgreSQL rejects
 * in text. Use it on any string that a stranger sends and the server stores
 * or looks up, so a bad character is refused (400) instead of crashing (500).
 */
// oxlint-disable-next-line no-control-regex -- matching control characters is the point: they are refused.
export const NO_CONTROL_CHARS = /^[^\u0000-\u001f\u007f]*$/;
export const NO_CONTROL_CHARS_MESSAGE = 'must not contain control characters';
