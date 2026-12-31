import { MAX_PARTICIPANTS } from "../config.js";
import { CAN_SET_VOLUME } from "../hooks/usePersonSound.js";
import { MicOffIcon } from "./Icons.jsx";
import SoundButton from "./SoundButton.jsx";

const INVITE_STATE = { offline: "Not here yet", lobby: "Waiting in the lobby", joined: "In the meeting" };

/** Sabke liye: kaun meeting mein hai. Interviewer ke liye: invites bhi manage karo. */
export default function PeoplePanel({ isHost, selfId, members, invites, ended, sound, onCopy, onRevoke, children }) {
  return (
    <div className="people">
      <h2>In the meeting ({members.length}/{MAX_PARTICIPANTS})</h2>
      <ul>
        {members.map((m) => (
          <li key={m.id}>
            <span className="person">{m.name}{m.id === selfId && " (You)"}</span>
            {m.isHost && <span className="hint">Interviewer</span>}
            {(!m.mic || m.hostMuted) && <span className="tile-muted"><MicOffIcon /><span className="sr-only">Mic off</span></span>}
            {m.id !== selfId && (
              <span className="person-sound">
                {CAN_SET_VOLUME && (
                  <input type="range" min="0" max="100" step="5" aria-label={`Volume of ${m.name}, only for you`} value={sound.soundOf(m.id).isOff ? 0 : Math.round(sound.soundOf(m.id).volume * 100)} onChange={(e) => sound.setVolume(m.id, e.target.value / 100)} />
                )}
                <SoundButton name={m.name} isOff={sound.soundOf(m.id).isOff} onClick={() => sound.toggle(m.id)} />
              </span>
            )}
          </li>
        ))}
      </ul>
      {members.length > 1 && <p className="hint">Volume changes only what you hear.</p>}
      {isHost && (
        <>
          <h2>Invites</h2>
          {invites.length === 0 && <p className="hint">Type a name above to invite a participant.</p>}
          <ul>
            {invites.map((invite) => (
              <li key={invite.token}>
                <span className="person">
                  {invite.name}
                  <span className="hint">{INVITE_STATE[invite.state]}</span>
                </span>
                <button className="btn small" type="button" disabled={ended} onClick={() => onCopy(invite)} aria-label={`Copy link for ${invite.name}`}>Link</button>
                <button
                  className="btn small"
                  type="button"
                  disabled={ended}
                  aria-label={`Remove ${invite.name}`}
                  onClick={() => window.confirm(`Remove ${invite.name}? Their invite link will stop working.`) && onRevoke(invite.token)}
                >
                  Remove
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
