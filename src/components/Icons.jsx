const Icon = ({ path }) => <svg className="icon" viewBox="0 0 24 24" aria-hidden="true"><path d={path} /></svg>;

const MIC = "M12 3a3 3 0 0 0-3 3v5a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3ZM5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21";

export const MicIcon = () => <Icon path={MIC} />;
export const MicOffIcon = () => <Icon path={`${MIC}M4 3l16 18`} />;
export const SpotlightIcon = () => <Icon path="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" />;
export const UnspotlightIcon = () => <Icon path="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5" />;
