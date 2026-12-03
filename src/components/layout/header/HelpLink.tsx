import { LuBookOpen, LuExternalLink } from 'react-icons/lu';

const DOCS_URL = 'https://wiki.gpac.io/Howtos/remote-monitoring/';

const HelpLink = () => (
  <a
    href={DOCS_URL}
    target="_blank"
    rel="noopener noreferrer"
    className="flex items-center gap-1.5 px-3 py-1.5 text-sm text-gray-300 hover:text-white rounded-lg hover:bg-gray-800 shrink-0"
    title="Open the remote monitoring documentation"
  >
    <LuBookOpen className="w-4 h-4" />
    Docs
    <LuExternalLink className="w-4 h-4 text-gray-400" />
  </a>
);

export default HelpLink;
