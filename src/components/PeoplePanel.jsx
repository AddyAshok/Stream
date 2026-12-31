import { MAX_PARTICIPANTS } from "../config.js";
import { CameraIcon, CameraOffIcon, MicIcon, MicOffIcon } from "./Icons.jsx";
import { STR } from "../strings.js";

const INVITE_STATE = { offline: STR.peoplePanel.notHereYet, lobby: STR.peoplePanel.waitingInTheLobby, joined: STR.peoplePanel.inTheMeeting };

/** Mic or camera of one person, always shown so on and off are easy to compare. */
function Status({ on, name, onIcon: OnIcon, offIcon: OffIcon }) {
  return <span className={on ? "status-on" : "tile-muted"} role="img" aria-label={`${name} ${on ? "on" : "off"}`} title={`${name} ${on ? "on" : "off"}`}>{on ? <OnIcon /> : <OffIcon />}</span>;
}

/** For everyone: who is in the meeting. For the interviewer: invites too. */
export default function PeoplePanel({ isHost, selfId, members, invites, ended, onCopy, onRevoke, children }) {
  return (
    <div className="people">
      <h2>{STR.peoplePanel.inTheMeeting2}{members.length}/{MAX_PARTICIPANTS})</h2>
      <ul>
        {members.map((m) => (
          <li key={m.id}>
            <span className="person">{m.name}{m.id === selfId && " (You)"}</span>
            {m.isHost && <span className="hint">{STR.common.interviewer}</span>}
            <Status name={STR.common.mic} on={m.mic && !m.hostMuted} onIcon={MicIcon} offIcon={MicOffIcon} />
            <Status name={STR.common.camera} on={m.video} onIcon={CameraIcon} offIcon={CameraOffIcon} />
          </li>
        ))}
      </ul>
      {isHost && (
        <>
          <h2>{STR.peoplePanel.invites}</h2>
          {invites.length === 0 && <p className="hint">{STR.peoplePanel.typeANameAboveTo}</p>}
          <ul>
            {invites.map((invite) => (
              <li key={invite.token}>
                <span className="person">
                  {invite.name}
                  <span className="hint">{INVITE_STATE[invite.state]}</span>
                </span>
                <button className="btn small" type="button" disabled={ended} onClick={() => onCopy(invite)} aria-label={STR.peoplePanel.copyLinkFor(invite.name)}>{STR.peoplePanel.link}</button>
                <button
                  className="btn small"
                  type="button"
                  disabled={ended}
                  aria-label={STR.peoplePanel.remove(invite.name)}
                  onClick={() => window.confirm(STR.peoplePanel.removeTheirInviteLinkWill(invite.name)) && onRevoke(invite.token)}
                >
                  {STR.common.remove}
                </button>
              </li>
            ))}
          </ul>
          {children}
        </>
      )}
    </div>
  );
}
