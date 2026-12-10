export const newTabNotice = ' (opens in new tab)';

export function externalLinkAttributes(href) {
  return /^(?:https?:)?\/\//i.test(href)
    ? { target: '_blank', rel: 'noopener noreferrer' }
    : {};
}
