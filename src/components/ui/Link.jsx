import { externalLinkAttributes, newTabNotice } from '../../lib/links.js';

export default function Link({ href, children }) {
  const external = externalLinkAttributes(href);

  return <a href={href} {...external}>{children}{external.target && <span className="sr-only">{newTabNotice}</span>}</a>;
}
