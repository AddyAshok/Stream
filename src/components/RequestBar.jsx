import { STR } from "../strings.js";

/** People without an invite who are asking to come in. */
export default function RequestBar({ requests, onApprove, onReject }) {
  return requests.map(({ id, name }) => (
    <div key={id} className="banner request" role="alert">
      <span><strong>{name}</strong> {STR.requestBar.wantsToJoin}</span>
      <button className="btn primary" type="button" onClick={() => onApprove(id)}>{STR.requestBar.approve}</button>
      <button className="btn" type="button" onClick={() => onReject(id)}>{STR.requestBar.reject}</button>
    </div>
  ));
}
