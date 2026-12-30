/** Bina invite wale log jo andar aane ki request kar rahe hain. */
export default function RequestBar({ requests, onApprove, onReject }) {
  return requests.map(({ id, name }) => (
    <div key={id} className="banner request" role="alert">
      <span><strong>{name}</strong> wants to join</span>
      <button className="btn primary" type="button" onClick={() => onApprove(id)}>Approve</button>
      <button className="btn" type="button" onClick={() => onReject(id)}>Reject</button>
    </div>
  ));
}
