const Icon = ({ path }) => <svg className="icon" viewBox="0 0 24 24" aria-hidden="true"><path d={path} /></svg>;

const MIC = "M12 3a3 3 0 0 0-3 3v5a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3ZM5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21";

export const MicIcon = () => <Icon path={MIC} />;
export const MicOffIcon = () => <Icon path={`${MIC}M4 3l16 18`} />;
const STAR = "M12 3.5l2.6 5.4 5.9.8-4.3 4.1 1 5.9-5.2-2.8-5.2 2.8 1-5.9-4.3-4.1 5.9-.8Z";

const SPEAKER = "M4 9.5v5h3.5L12 18.5v-13L7.5 9.5Z";
export const SoundIcon = () => <Icon path={`${SPEAKER}M15.5 9a4.5 4.5 0 0 1 0 6M18 6.5a8 8 0 0 1 0 11`} />;
export const SoundOffIcon = () => <Icon path={`${SPEAKER}M16 9.5l5 5M21 9.5l-5 5`} />;

export const SpotlightIcon = () => <Icon path={STAR} />;
export const UnspotlightIcon = () => <Icon path={`${STAR}M4 3l16 18`} />;
export const FullScreenIcon = () => <Icon path="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" />;
export const ExitFullScreenIcon = () => <Icon path="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5" />;

// Control bar icons, shown on phones.
const CAMERA = "M3 7h11v10H3zM14 10.5l6-3.5v10l-6-3.5";
export const CameraIcon = () => <Icon path={CAMERA} />;
export const CameraOffIcon = () => <Icon path={`${CAMERA}M4 3l16 18`} />;
export const ShareIcon = () => <Icon path="M3 4h18v12H3zM8 20h8M12 13V7M9 10l3-3 3 3" />;
export const LeaveIcon = () => <Icon path="M3 13c5-5 13-5 18 0l-2.5 3.5-4-2v-2.5h-5v2.5l-4 2Z" />;
export const StartIcon = () => <Icon path="M7 5l12 7-12 7Z" />;
export const RecordIcon = () => <Icon path="M12 5a7 7 0 1 0 0 14 7 7 0 0 0 0-14Z" />;
export const StopIcon = () => <Icon path="M7 7h10v10H7z" />;
export const PreviewIcon = () => <Icon path="M2 12s4-6 10-6 10 6 10 6-4 6-10 6S2 12 2 12ZM12 9.5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5Z" />;
export const LayoutIcon = () => <Icon path="M3 5h18v14H3zM14 5v14M14 12h7" />;
export const MoreIcon = () => <Icon path="M5 11.5v1M12 11.5v1M19 11.5v1" />;
export const SmileIcon = () => <Icon path="M12 3.5a8.5 8.5 0 1 0 0 17 8.5 8.5 0 0 0 0-17ZM8 14a4.6 4.6 0 0 0 8 0M9 9.5v.5M15 9.5v.5" />;
export const ChatIcon = () => <Icon path="M4 5h16v11H11l-5 4v-4H4Z" />;
export const AddPersonIcon = () => <Icon path="M10 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7ZM3.5 20a6.5 6.5 0 0 1 13 0M18.5 8v6M15.5 11h6" />;
export const FlipCameraIcon = () => <Icon path="M4 7h4l1.5-2h5L16 7h4v12H4zM15.5 12a3.7 3.7 0 0 0-6.8-1M8.5 14a3.7 3.7 0 0 0 6.8 1M8.5 9v2.2h2.2M15.5 17v-2.2h-2.2" />;
export const BackgroundIcon = () => <Icon path="M3 5h18v14H3ZM3 15l4-5 3 3.5M14 13l3-4 4 5M12 12.5a2 2 0 1 0 0-4 2 2 0 0 0 0 4ZM8 19c0-3 1.5-4.5 4-4.5s4 1.500 4 4.500" />;
export const FilterIcon = () => <Icon path="M5 19L15.5 8.5M14 4l.8 2.2L17 7l-2.2.8L14 10l-.8-2.2L11 7l2.2-.8ZM19 11l.6 1.4L21 13l-1.4.6L19 15l-.6-1.4L17 13l1.4-.6ZM7 5l.6 1.4L9 7l-1.4.6L7 9l-.6-1.4L5 7l1.4-.6Z" />;
export const HideIcon = () => <Icon path="M4 5h16v14H4zM4 15h16" />;
export const PhoneIcon = () => <Icon path="M8 3h8v18H8zM11 18h2" />;
